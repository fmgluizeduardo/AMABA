// Mantém os dados atualizados e trata falta de internet.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SessionError, usingToken } from './session';
import type { LivePart, Snapshot } from '@/lib/model';
import type { Command } from '@/server/commands';
import { errorText, request, send, type Alert, type InstallEvent, type InstallInfo } from './core';

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;
function watchDisplayMode(update: () => void) {
  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener('change', update);
  return () => mq.removeEventListener('change', update);
}
export function useInstall(): InstallInfo {
  const active = useSyncExternalStore(watchDisplayMode, standalone, () => false);
  const [confirmed, setConfirmed] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const save = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    const done = () => {
      setPrompt(null);
      setConfirmed(true);
    };
    window.addEventListener('beforeinstallprompt', save);
    window.addEventListener('appinstalled', done);
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
    return () => {
      window.removeEventListener('beforeinstallprompt', save);
      window.removeEventListener('appinstalled', done);
    };
  }, []);
  const ios =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const android = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
  return { prompt, installed: active || confirmed, ios, android };
}

export function useKeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = document.documentElement.style;
    const sync = () => {
      if (viewport.scale !== 1) return;
      style.setProperty('--visible-height', `${viewport.height}px`);
      style.setProperty('--visible-offset', `${viewport.offsetTop}px`);
    };
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
    };
  }, []);
}

export function useCommunity(
  initial: Snapshot,
  toast: Alert,
  inChat: boolean,
  onSwitch: (next: Snapshot) => void,
) {
  const [data, setData] = useState(initial);
  const [pending, setPending] = useState(0);
  const [offline, setOffline] = useState(false);
  const [typing, setTyping] = useState<{ roomId: string; userId: string } | null>(null);
  const chatting = useRef(inChat);
  const version = useRef(initial.rev);
  const running = useRef<Promise<void> | null>(null);
  const queued = useRef<Promise<void> | null>(null);
  // One request at a time. A call made meanwhile waits for exactly one fresh request afterwards,
  // so slow networks still receive every answer.
  const reload = useCallback(
    function load(): Promise<void> {
      if (running.current)
        return (queued.current ??= running.current.then(() => {
          queued.current = null;
          return load();
        }));
      // Envia o número da última versão recebida: se nada mudou, volta só a parte leve.
      const run = request<Snapshot | LivePart>(`/api/community?rev=${encodeURIComponent(version.current)}`)
        .then(async (result) => {
          if (result.me.id !== initial.me.id) return onSwitch(await request<Snapshot>('/api/community'));
          if ('rev' in result) {
            version.current = result.rev;
            setData(result);
          } else
            setData((old) => ({
              ...old,
              ...result,
              people: old.people.map((p) => {
                const online = result.online.includes(p.id);
                return p.online === online ? p : { ...p, online };
              }),
            }));
          setOffline(false);
        })
        .catch((error) => {
          if (!(error instanceof SessionError)) setOffline(true);
        })
        .finally(() => {
          running.current = null;
        });
      running.current = run;
      return run;
    },
    [initial.me.id, onSwitch],
  );
  const change = useCallback(
    async (command: Command, file?: File | null) => {
      setPending((n) => n + 1);
      try {
        const result = await send(command, file);
        await reload();
        return result;
      } catch (e) {
        toast(errorText(e), true);
        return null;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [reload, toast],
  );
  useEffect(() => {
    let stream: EventSource | undefined;
    let reconnect: ReturnType<typeof setTimeout>;
    let live = false;
    let typingTimer: ReturnType<typeof setTimeout>, delay: ReturnType<typeof setTimeout>;
    let last = Date.now();
    const update = () => {
      last = Date.now();
      void reload();
    };
    const stop = () => {
      stream?.close();
      stream = undefined;
      live = false;
    };
    const start = () => {
      // EventSource cannot send the test-mode header, so that mode relies on polling.
      if (document.hidden || !navigator.onLine || !('EventSource' in window) || stream || usingToken())
        return;
      stream = new EventSource('/api/live');
      // Sync on every (re)connection: something may have changed while there was no channel.
      stream.onopen = () => {
        live = true;
        update();
      };
      stream.onerror = () => {
        live = false;
        // After an HTTP error the browser gives up; open a new channel a little later.
        if (stream?.readyState === EventSource.CLOSED) {
          stream = undefined;
          clearTimeout(reconnect);
          reconnect = setTimeout(start, 8000);
        }
      };
      stream.onmessage = (e) => {
        const value = JSON.parse(e.data);
        if (value.roomId && value.userId) {
          clearTimeout(typingTimer);
          setTyping(value);
          typingTimer = setTimeout(() => setTyping(null), 3600);
        } else {
          setTyping(null);
          clearTimeout(delay);
          delay = setTimeout(update, 130);
        }
      };
    };
    const restore = () => {
      if (document.hidden) stop();
      else {
        start();
        update();
      }
    };
    const lost = () => {
      stop();
      setOffline(true);
    };
    const fallback = setInterval(() => {
      if (document.hidden || running.current) return;
      const wait = live ? (chatting.current ? 20000 : 60000) : chatting.current ? 3000 : 8000;
      if (Date.now() - last >= wait) update();
    }, 1000);
    document.addEventListener('visibilitychange', restore);
    window.addEventListener('online', restore);
    window.addEventListener('offline', lost);
    start();
    return () => {
      stop();
      clearInterval(fallback);
      clearTimeout(reconnect);
      clearTimeout(delay);
      clearTimeout(typingTimer);
      document.removeEventListener('visibilitychange', restore);
      window.removeEventListener('online', restore);
      window.removeEventListener('offline', lost);
    };
  }, [reload]);
  // Changing tabs must not recreate the channel (that used to lose events); just bring fresh data.
  useEffect(() => {
    chatting.current = inChat;
    if (inChat) void Promise.resolve().then(reload);
  }, [inChat, reload]);
  return { data, reload, change, working: pending > 0, offline, typing };
}
