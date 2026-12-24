// Botão que liga as notificações no aparelho.
import { useEffect, useState } from 'react';
import { BellRing, LoaderCircle, Smartphone } from 'lucide-react';
import { request, useApp } from './core';

const setDevice = (action: 'enable' | 'disable' | 'status', subscription: PushSubscription) =>
  request<{ enabled: boolean }>('/api/push', {
    method: 'POST',
    headers: { 'x-motora': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, subscription: subscription.toJSON() }),
  });
function applicationKey(key: string) {
  const base64 = key
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(key.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
type PushState = 'loading' | 'install' | 'unsupported' | 'off' | 'on';
function usePush() {
  const { options, install, toast } = useApp();
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [pending, setPending] = useState(false);
  const key = options.pushKey;
  useEffect(() => {
    if (!key || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    let active = true;
    void navigator.serviceWorker.ready
      .then(async (worker) => {
        const device = await worker.pushManager.getSubscription();
        const stored = device && (await setDevice('status', device));
        if (active) {
          setEnabled(!!stored?.enabled);
          setRegistration(worker);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key]);
  const state: PushState =
    install.ios && !install.installed
      ? 'install'
      : typeof window !== 'undefined' && !('PushManager' in window)
        ? 'unsupported'
        : !registration
          ? 'loading'
          : enabled
            ? 'on'
            : 'off';
  const toggle = async () => {
    if (!registration || !key) return;
    setPending(true);
    try {
      if (enabled) {
        const device = await registration.pushManager.getSubscription();
        if (device) {
          await setDevice('disable', device);
          await device.unsubscribe();
        }
        setEnabled(false);
        toast('Notificações desativadas neste aparelho');
      } else {
        // O pedido de permissão precisa nascer deste toque (exigência do Safari).
        const device = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationKey(key),
        });
        await setDevice('enable', device);
        setEnabled(true);
        toast('Notificações ativadas neste aparelho');
      }
    } catch {
      toast('Permita as notificações deste site nas configurações do navegador e tente de novo.', true);
    } finally {
      setPending(false);
    }
  };
  return { state, pending, toggle };
}
export function PushToggle() {
  const { open } = useApp();
  const { state, pending, toggle } = usePush();
  if (state === 'install')
    return (
      <button onClick={() => open({ kind: 'install' })}>
        <Smartphone />
        Instale para receber alarmes com o app fechado
      </button>
    );
  if (state === 'unsupported')
    return (
      <p className="secondary push-note">
        Este navegador não recebe notificações. Use o Chrome, ou o app instalado no iPhone.
      </p>
    );
  const on = state === 'on';
  return (
    <button role="switch" aria-checked={on} disabled={pending || state === 'loading'} onClick={toggle}>
      {pending ? <LoaderCircle className="spin" /> : <BellRing />}Alarmes e avisos com o app fechado
      <span className={`switch${on ? ' on' : ''}`} />
    </button>
  );
}
/** Lembrete na tela inicial enquanto o aparelho não estiver pronto para receber alarmes. */
export function PushReminder() {
  const { open } = useApp();
  const { state, pending, toggle } = usePush();
  if (state !== 'off' && state !== 'install') return null;
  return (
    <div className="notice-card">
      <BellRing size={21} />
      <span>
        <strong>Receba alarmes com o app fechado</strong>
        <small>
          {state === 'install'
            ? 'No iPhone, instale o app na tela inicial primeiro.'
            : 'Sem isso, a sirene só toca com o app aberto.'}
        </small>
      </span>
      <button
        className="button small"
        disabled={pending}
        onClick={() => (state === 'install' ? open({ kind: 'install' }) : void toggle())}
      >
        {state === 'install' ? 'Instalar' : 'Ativar'}
      </button>
    </div>
  );
}
