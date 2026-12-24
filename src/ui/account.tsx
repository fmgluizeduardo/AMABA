// Minha conta, configurações, troca de senha e instruções de instalação.
import { useState, type ReactNode } from 'react';
import { PushToggle } from './push-toggle';
import {
  BellRing,
  Bookmark,
  Check,
  ChevronRight,
  CircleUserRound,
  Download,
  EllipsisVertical,
  KeyRound,
  LogOut,
  MonitorDown,
  PlusSquare,
  Settings as SettingsIcon,
  Share,
  ShieldCheck,
  UserRoundPlus,
  Volume2,
} from 'lucide-react';
import { roles } from '@/lib/model';
import { PasswordForm } from './cadastro';
import { setSessionToken, usingToken } from './session';
import { accountAction, errorText, useApp, type InstallInfo } from './core';
import { Face, Modal, Name, Tabs } from './shared';

export function ChangePassword() {
  const { open, toast } = useApp();
  return (
    <Modal title="Alterar senha" close={() => open(null)} small>
      <PasswordForm
        done={async (issued) => {
          // Na prévia local a nova sessão chega no corpo da resposta; na Vercel, em cookie.
          if (usingToken() && issued) setSessionToken(issued);
          open(null);
          toast('Senha alterada. Os outros aparelhos foram desconectados.');
        }}
      />
    </Modal>
  );
}
function useLogout() {
  const { open, toast, signOut } = useApp();
  return () =>
    open({
      kind: 'confirm',
      title: 'Sair da comunidade?',
      text: 'Você poderá voltar usando seu e-mail e senha. Este aparelho deixa de receber alarmes.',
      label: 'Sair',
      confirm: async () => {
        try {
          await accountAction({ op: 'logout' });
          signOut();
        } catch (e) {
          toast(errorText(e), true);
        }
      },
    });
}
export function ProfileMenu() {
  const {
    data: { me },
    open,
    go,
  } = useApp();
  const logout = useLogout();
  return (
    <Modal title="Minha conta" close={() => open(null)} small>
      <div className="profile-summary">
        <Face user={me} size={56} live />
        <div>
          <Name user={me} />
          <small>{roles[me.role]}</small>
        </div>
      </div>
      <div className="link-list">
        <button onClick={() => open({ kind: 'person', id: me.id })}>
          <CircleUserRound />
          Meu perfil
          <ChevronRight />
        </button>
        <button onClick={() => go('salvos')}>
          <Bookmark />
          Publicações salvas
          <ChevronRight />
        </button>
        <button onClick={() => go('configuracoes')}>
          <SettingsIcon />
          Configurações
          <ChevronRight />
        </button>
        <button onClick={() => open({ kind: 'invite' })}>
          <UserRoundPlus />
          Convidar motorista
          <ChevronRight />
        </button>
        <button onClick={logout} className="red">
          <LogOut />
          Sair
        </button>
      </div>
    </Modal>
  );
}
export function Settings() {
  const {
    data: { me },
    install,
    go,
    open,
    toast,
  } = useApp();
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem('mb-som') === 'sim';
    } catch {
      return false;
    }
  });
  const logout = useLogout();
  function toggle() {
    localStorage.setItem('mb-som', sound ? 'não' : 'sim');
    setSound(!sound);
    toast(sound ? 'Avisos sonoros desativados' : 'Avisos sonoros ativados');
  }
  return (
    <section className="settings-grid">
      <div className="surface settings-card">
        <div className="profile-summary">
          <Face user={me} size={64} />
          <div>
            <Name user={me} />
            <small>{me.email}</small>
          </div>
        </div>
        <div className="link-list">
          <button onClick={() => open({ kind: 'person', id: me.id })}>
            <CircleUserRound />
            Meu cadastro
            <ChevronRight />
          </button>
          <button onClick={() => go('salvos')}>
            <Bookmark />
            Publicações salvas
            <ChevronRight />
          </button>
          <button onClick={() => open({ kind: 'password' })}>
            <KeyRound />
            Alterar senha
            <ChevronRight />
          </button>
          <button onClick={logout} className="red">
            <LogOut />
            Sair da conta
          </button>
        </div>
      </div>
      <div className="rail">
        <div className="surface settings-card">
          <h2>
            <BellRing size={20} />
            Aplicativo
          </h2>
          <div className="link-list">
            <PushToggle />
            <button role="switch" aria-checked={sound} onClick={toggle}>
              <Volume2 />
              Som de mensagens no app
              <span className={`switch${sound ? ' on' : ''}`} />
            </button>
            <button onClick={() => open({ kind: 'install' })}>
              <Download />
              {install.installed ? 'App instalado' : 'Instalar app'}
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="surface settings-card permissions">
          <h2>
            <ShieldCheck size={20} />
            Nível de acesso
          </h2>
          <strong>{roles[me.role]}</strong>
          <p className="secondary">
            {me.role === 'admin'
              ? 'Você aprova, cadastra, edita e remove motoristas, responde relatos, consulta os registros e modera a comunidade.'
              : me.role === 'moderador'
                ? 'Além de participar, você fixa avisos e modera o mural, os grupos e os eventos. Cadastros são decididos pelos administradores.'
                : 'Você conversa, aciona alarmes, publica no mural, cria grupos, agenda reuniões e convida motoristas.'}
          </p>
          {me.role === 'admin' && (
            <button className="see" onClick={() => go('admin')}>
              Abrir administração <ChevronRight size={15} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
export function Instructions({ info }: { info: InstallInfo }) {
  const [system, set] = useState(info.ios ? 'iPhone' : info.android ? 'Android' : 'Computador');
  const [tried, setTried] = useState(false);
  const install = async () => {
    try {
      await info.prompt?.prompt();
      await info.prompt?.userChoice;
    } catch {
      /* Native prompts can only be used once. */
    }
    setTried(true);
  };
  const steps: Record<string, ReactNode[]> = {
    iPhone: [
      <>
        Abra este site no <strong>Safari</strong>.
      </>,
      <>
        Toque em <Share size={17} /> <strong>Compartilhar</strong> na barra do navegador.
      </>,
      <>
        Escolha <PlusSquare size={17} /> <strong>Adicionar à Tela de Início</strong> e confirme em
        Adicionar.
      </>,
    ],
    Android: [
      <>
        Abra este site no <strong>Chrome</strong>.
      </>,
      <>
        Toque no menu <EllipsisVertical size={18} /> no canto superior direito.
      </>,
      <>
        Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong> e
        confirme.
      </>,
    ],
    Computador: [
      <>
        Abra o site no <strong>Chrome</strong> ou <strong>Edge</strong>.
      </>,
      <>
        Clique no ícone <MonitorDown size={17} /> de instalação na barra de endereços ou no menu do
        navegador.
      </>,
      <>
        Confirme em <strong>Instalar</strong>.
      </>,
    ],
  };
  return (
    <div className="install-info">
      <img src="/icone-192.png" alt="" width={78} height={78} />
      <h2>Motora Barretos</h2>
      {info.installed ? (
        <p className="installed">
          <Check size={18} />O aplicativo já está instalado.
        </p>
      ) : (
        <>
          <p className="secondary">Acesse sua comunidade pela tela inicial do dispositivo.</p>
          {info.prompt && !tried && (
            <button className="button wide" onClick={install}>
              <Download size={18} />
              Instalar agora
            </button>
          )}
          <Tabs
            items={['Android', 'iPhone', 'Computador']}
            select={set}
            value={system}
            label="Escolher dispositivo"
          />
          <ol>
            {steps[system].map((text, i) => (
              <li key={i}>
                <i>{i + 1}</i>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
export function Install() {
  const { install, open } = useApp();
  return (
    <Modal title="Instalar app" close={() => open(null)}>
      <Instructions info={install} />
    </Modal>
  );
}
