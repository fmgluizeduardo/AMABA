// Monta o aplicativo: escolhe a tela, abre janelas e mostra avisos.
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, WifiOff, X } from 'lucide-react';
import type { AccountOptions, Gate, Person, Snapshot } from '@/lib/model';
import {
  AppContext,
  routeFromHash,
  type MessageBox,
  type Page,
  type Panel,
  type Route,
  useApp,
} from './core';
import { useCommunity, useInstall, useKeyboardViewport } from './connection';
import {
  type Entry,
  openSession,
  SESSION_LOST,
  setSessionToken,
  storedToken,
  useMediaUrl,
} from './session';
import { Confirm } from './shared';
import { Alerts, BottomNav, Find, Header, Menu, SideBar } from './navigation';
import { Home } from './home';
import { Board, WritePost } from './board';
import { Chat } from './chat';
import { Activities, ActivityDetail, CreateActivity } from './agenda';
import { CreateGroup, Directory, GroupDetail, Groups, PersonDetail } from './groups';
import { ChangePassword, Install, ProfileMenu, Settings } from './account';
import { Access, Waiting } from './cadastro';
import { AlarmBanner, Alarms, AlarmWatch, TriggerAlarm } from './alarme';
import { NewReport, Reports } from './relatos';
import { Admin } from './admin';
import { Invite } from './convite';
import { Help } from './ajuda';

export function Motora({
  initial,
  gate,
  options,
}: {
  initial: Snapshot | null;
  gate: Gate | null;
  options: AccountOptions;
}) {
  const install = useInstall();
  useKeyboardViewport();
  // Entrar e sair só trocam este estado. O aplicativo nunca recarrega a página sozinho.
  const [session, setSession] = useState({ data: initial, gate, n: 0, ended: false });
  const [setup, setSetup] = useState(options.setup);
  const enter = useCallback((entry: Entry) => {
    setSetup(false);
    setSession((s) => ({ ...entry, n: s.n + 1, ended: false }));
  }, []);
  const switchUser = useCallback((data: Snapshot) => enter({ data, gate: null }), [enter]);
  const signIn = useCallback(
    async (issued?: string) => {
      const entry = await openSession(issued);
      if (issued || entry.data) history.replaceState(null, '', '/');
      enter(entry);
    },
    [enter],
  );
  const signOut = useCallback(() => {
    setSessionToken(null);
    history.replaceState(null, '', '/');
    setSession((s) => ({ data: null, gate: null, n: s.n + 1, ended: false }));
  }, []);
  useEffect(() => {
    const lost = () => {
      setSessionToken(null);
      setSession((s) => (s.data ? { data: null, gate: null, n: s.n + 1, ended: true } : s));
    };
    window.addEventListener(SESSION_LOST, lost);
    return () => window.removeEventListener(SESSION_LOST, lost);
  }, []);
  useEffect(() => {
    // Prévia local sem cookies: recupera a sessão desta aba depois de atualizar a página.
    const saved = storedToken();
    if (initial || gate || !saved) return;
    void openSession(saved)
      .then(enter)
      .catch(() => {});
  }, [initial, gate, enter]);
  if (session.gate)
    return (
      <Waiting
        key={session.gate.state}
        gate={session.gate}
        install={install}
        signIn={signIn}
        signOut={signOut}
      />
    );
  if (!session.data)
    return (
      <Access
        // O convite só vale na chegada: depois de entrar uma vez, a tela inicial passa a ser o login.
        options={session.n ? { ...options, invite: null } : options}
        setup={setup}
        install={install}
        signIn={signIn}
        ended={session.ended}
      />
    );
  return (
    <Community
      key={session.n}
      initial={session.data}
      options={options}
      install={install}
      onSwitch={switchUser}
      signOut={signOut}
    />
  );
}

function Community({
  initial,
  options,
  install,
  onSwitch,
  signOut,
}: {
  initial: Snapshot;
  options: AccountOptions;
  install: ReturnType<typeof useInstall>;
  onSwitch: (next: Snapshot) => void;
  signOut: () => void;
}) {
  const [route, setRoute] = useState<Route>({ page: 'inicio' });
  const [panel, setPanel] = useState<Panel | null>(null);
  const closing = useRef(false);
  const shown = useRef('');
  // Dialogs get their own history entry, so the phone's back button closes them first.
  const open = useCallback((next: Panel | null) => {
    const layered = !!history.state?.mbPanel;
    if (next) {
      if (!layered) history.pushState({ mbPanel: true }, '');
      setPanel(next);
    } else if (layered && !closing.current) {
      closing.current = true;
      history.back();
    } else setPanel(null);
  }, []);
  const [message, setMessage] = useState<MessageBox | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((label: string, error = false) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage({ label, error });
    timer.current = setTimeout(() => setMessage(null), error ? 4600 : 3000);
  }, []);
  const connection = useCommunity(initial, toast, route.page === 'conversas', onSwitch);
  const { data, offline, reload } = connection;
  const go = useCallback((page: Page, id?: string) => {
    setPanel(null);
    const hash = `#${page}${id ? `/${id}` : ''}`;
    if (history.state?.mbPanel) history.replaceState(null, '', hash);
    else if (location.hash !== hash) history.pushState(null, '', hash);
    shown.current = `${page}/${id || ''}`;
    setRoute({ page, id });
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const apply = () => {
      closing.current = false;
      setPanel(null);
      const next = routeFromHash();
      const key = `${next.page}/${next.id || ''}`;
      if (shown.current === key) return;
      shown.current = key;
      setRoute(next);
      window.scrollTo(0, 0);
    };
    const keyboard = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open({ kind: 'search' });
      }
      if (e.key === 'Escape') open(null);
    };
    if (history.state?.mbPanel) history.replaceState(null, '', location.href);
    apply();
    window.addEventListener('popstate', apply);
    window.addEventListener('hashchange', apply);
    window.addEventListener('keydown', keyboard);
    return () => {
      window.removeEventListener('popstate', apply);
      window.removeEventListener('hashchange', apply);
      window.removeEventListener('keydown', keyboard);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [open]);
  const directory = useMemo(() => new Map(data.people.map((p) => [p.id, p])), [data.people]);
  const person = useCallback(
    (id: string): Person =>
      directory.get(id) || {
        id,
        name: 'Motorista removido',
        online: false,
        avatar: null,
        role: 'motorista',
        car: '',
        carColor: '',
        city: '',
        platforms: [],
        periods: [],
        blocked: false,
      },
    [directory],
  );
  const groups = data.rooms.filter((r) => !r.direct);
  const chats = data.rooms
    .filter((r) => r.joined)
    .sort((a, b) => (b.last?.created ?? b.created) - (a.last?.created ?? a.created));
  const unread = chats.reduce((sum, room) => sum + room.unread, 0);
  const previous = useRef(unread);
  useEffect(() => {
    document.title = `${unread ? `(${unread}) ` : ''}Motora Barretos`;
    if ('setAppBadge' in navigator)
      void (unread ? navigator.setAppBadge(unread) : navigator.clearAppBadge()).catch(() => {});
    if (unread > previous.current && localStorage.getItem('mb-som') === 'sim') {
      try {
        const ctx = new AudioContext();
        const note = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.09, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
        note.frequency.value = 744;
        note.connect(gain);
        gain.connect(ctx.destination);
        note.start();
        note.stop(ctx.currentTime + 0.28);
        note.onended = () => void ctx.close();
      } catch {
        /* Some phones require a foreground gesture for sound. */
      }
    }
    previous.current = unread;
  }, [unread]);
  return (
    <AppContext.Provider
      value={{
        signOut,
        ...connection,
        ...route,
        go,
        panel,
        open,
        toast,
        options,
        person,
        chats,
        groups,
        unread,
        install,
      }}
    >
      <div
        id="shell"
        className={`shell page-${route.page}${route.page === 'conversas' && route.id ? ' in-thread' : ''}`}
      >
        <SideBar />
        <div className="workspace">
          <Header />
          <AlarmBanner />
          {offline && (
            <button type="button" className="offline-bar" onClick={() => void reload()}>
              <WifiOff size={15} /> Sem conexão. Toque para atualizar.
            </button>
          )}
          <main className="page-container">
            <Screen />
          </main>
        </div>
        <BottomNav />
      </div>
      {panel && <Dialog key={panel.kind} panel={panel} />}
      <AlarmWatch />
      {message && (
        <button
          className={`toast${message.error ? ' toast-error' : ''}`}
          role="status"
          onClick={() => setMessage(null)}
        >
          {message.error ? <CircleAlert size={20} /> : <CheckCircle2 size={20} />}
          {message.label}
          <X size={16} />
        </button>
      )}
    </AppContext.Provider>
  );
}
function Screen() {
  const { page, id } = useApp();
  switch (page) {
    case 'inicio':
      return <Home />;
    case 'conversas':
      return <Chat />;
    case 'mural':
    case 'salvos':
      return <Board key={id || 'board'} />;
    case 'grupos':
      return <Groups />;
    case 'agenda':
    case 'acoes':
      return <Activities key={id || page} />;
    case 'motoristas':
      return <Directory />;
    case 'configuracoes':
      return <Settings />;
    case 'alarmes':
      return <Alarms />;
    case 'relatos':
      return <Reports />;
    case 'admin':
      return <Admin />;
    case 'ajuda':
      return <Help />;
  }
}
function Dialog({ panel }: { panel: Panel }) {
  const { open } = useApp();
  switch (panel.kind) {
    case 'image':
      return <Lightbox url={panel.url} />;
    case 'search':
    case 'newChat':
      return <Find chat={panel.kind === 'newChat'} />;
    case 'alerts':
      return <Alerts />;
    case 'profile':
      return <ProfileMenu />;
    case 'menu':
      return <Menu />;
    case 'install':
      return <Install />;
    case 'password':
      return <ChangePassword />;
    case 'alarm':
      return <TriggerAlarm />;
    case 'invite':
      return <Invite />;
    case 'report':
      return <NewReport type={panel.type} />;
    case 'post':
      return <WritePost postId={panel.id} />;
    case 'newGroup':
      return <CreateGroup />;
    case 'group':
      return <GroupDetail id={panel.id} />;
    case 'person':
      return <PersonDetail id={panel.id} />;
    case 'newActivity':
      return <CreateActivity type={panel.type} group={panel.group} />;
    case 'activity':
      return <ActivityDetail id={panel.id} />;
    case 'confirm':
      return <Confirm prompt={panel} />;
  }
}
function Lightbox({ url }: { url: string }) {
  const { open } = useApp();
  const source = useMediaUrl(url);
  return (
    <div
      className="lightbox"
      role="dialog"
      aria-label="Foto ampliada"
      aria-modal="true"
      onClick={() => open(null)}
    >
      <button autoFocus className="icon-button" aria-label="Fechar foto">
        <X />
      </button>
      <img src={source} alt="Foto ampliada" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
