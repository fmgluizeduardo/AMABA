// Login, primeiro acesso, convite, ficha completa e tela de espera.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Camera,
  Clock3,
  Download,
  Eye,
  EyeOff,
  FileImage,
  KeyRound,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import {
  periodOptions,
  platformOptions,
  roles,
  type AccountOptions,
  type Ficha,
  type Gate,
  type Role,
} from '@/lib/model';
import { accountAction, errorText, prepareImage, request, sendForm, type InstallInfo } from './core';
import { formFields, LocalPreview, Modal } from './shared';
import { Instructions } from './account';

type SignIn = (issued?: string) => Promise<void>;

export function PasswordInput({
  name = 'password',
  label,
  current = false,
}: {
  name?: string;
  label: string;
  current?: boolean;
}) {
  const [visible, toggle] = useState(false);
  return (
    <label>
      {label}
      <div className="password-input">
        <input
          name={name}
          required
          type={visible ? 'text' : 'password'}
          autoComplete={current ? 'current-password' : 'new-password'}
          minLength={current ? 1 : 8}
          maxLength={128}
          placeholder={current ? 'Digite sua senha' : 'No mínimo 8 caracteres'}
        />
        <button
          type="button"
          aria-label={visible ? 'Ocultar senha' : 'Ver senha'}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </label>
  );
}
const ErrorLine = ({ children }: { children: string }) =>
  children ? (
    <p className="form-error" role="alert">
      {children}
    </p>
  ) : null;
function SendButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button className="button wide" disabled={busy}>
      {busy && <LoaderCircle size={18} className="spin" />}
      {children}
    </button>
  );
}
/** Controla envio, erro e botão ocupado dos formulários fora da comunidade. */
function useSender() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}

function PhotoField({
  label,
  hint,
  file,
  set,
  camera,
  saved,
  fail,
}: {
  label: string;
  hint: string;
  file: File | null;
  set: (file: File | null) => void;
  camera?: boolean;
  saved?: boolean;
  fail: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  async function choose(selected: File) {
    setLoading(true);
    fail('');
    try {
      set(await prepareImage(selected, camera === undefined ? 1900 : 1400));
    } catch (e) {
      fail(errorText(e));
    } finally {
      setLoading(false);
    }
  }
  const Icon = camera === undefined ? FileImage : Camera;
  return (
    <div className="photo-field">
      <strong>{label}</strong>
      <small>{hint}</small>
      <input
        hidden
        type="file"
        ref={input}
        accept="image/*"
        capture={camera ? 'user' : undefined}
        aria-label={label}
        onChange={(e) => {
          const item = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (item) void choose(item);
        }}
      />
      <button
        type="button"
        className="upload-area"
        disabled={loading}
        onClick={() => input.current?.click()}
      >
        {file && <LocalPreview file={file} alt={`Prévia: ${label}`} />}
        <span>
          {loading ? <LoaderCircle className="spin" size={20} /> : <Icon size={20} />}
          {file
            ? 'Trocar foto'
            : saved
              ? 'Já enviada. Toque para trocar'
              : camera
                ? 'Abrir a câmera'
                : 'Escolher imagem'}
        </span>
      </button>
    </div>
  );
}
function Chips({
  options,
  value,
  set,
  label,
}: {
  options: string[];
  value: string[];
  set: (value: string[]) => void;
  label: string;
}) {
  return (
    <div className="choice-chips" role="group" aria-label={label}>
      {options.map((option) => {
        const on = value.includes(option);
        return (
          <button
            type="button"
            key={option}
            aria-pressed={on}
            onClick={() => set(on ? value.filter((v) => v !== option) : [...value, option])}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
export type FichaResult = { data: Record<string, unknown>; selfie: File | null; proof: File | null };
/** Ficha completa do motorista: usada no convite, na correção e pelo administrador. */
export function FichaForm({
  initial,
  saved,
  by,
  withPassword,
  role,
  lockRole,
  button,
  submit,
}: {
  initial?: Ficha;
  saved?: boolean | { selfie: boolean; proof: boolean };
  by: 'motorista' | 'admin';
  withPassword?: boolean;
  role?: Role;
  lockRole?: boolean;
  button: string;
  submit: (result: FichaResult) => Promise<void>;
}) {
  const known = platformOptions;
  const [platforms, setPlatforms] = useState(initial?.platforms.filter((p) => known.includes(p)) || []);
  const [periods, setPeriods] = useState(initial?.periods || []);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const { busy, error, run, setError } = useSender();
  const has = typeof saved === 'object' ? saved : { selfie: !!saved, proof: !!saved };
  const admin = by === 'admin';
  const creating = admin && !initial;
  function send(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const raw = new FormData(e.currentTarget);
    const others = get('other')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const list = [...platforms, ...others];
    if (!list.length) return setError('Escolha ao menos uma plataforma.');
    if (!periods.length) return setError('Escolha ao menos um período de trabalho.');
    if (!selfie && !has.selfie) return setError('Falta a selfie atualizada.');
    if (!proof && !has.proof) return setError('Falta o print do perfil da Uber.');
    void run(() =>
      submit({
        selfie,
        proof,
        data: {
          name: get('name'),
          email: get('email'),
          city: get('city'),
          car: get('car'),
          carYear: Number(get('carYear')),
          carColor: get('carColor'),
          plate: get('plate'),
          platforms: list,
          periods,
          ...(withPassword ? { password: String(raw.get('password')) } : {}),
          ...(role ? { role: get('role') || role } : {}),
          ...(!admin || creating ? { consent: raw.get('consent') === 'on' } : {}),
        },
      }),
    );
  }
  return (
    <form className="fields ficha-form" onSubmit={send}>
      <fieldset>
        <legend>Dados pessoais</legend>
        <label>
          Nome completo
          <input
            name="name"
            required
            minLength={5}
            maxLength={60}
            defaultValue={initial?.name}
            autoComplete="name"
          />
        </label>
        <div className="split-fields stacked">
          <label>
            E-mail
            <input
              name="email"
              type="email"
              required
              maxLength={200}
              defaultValue={initial?.email}
              autoComplete={admin ? 'off' : 'email'}
              placeholder="nome@email.com"
            />
          </label>
          <label>
            Cidade
            <input
              name="city"
              required
              minLength={2}
              maxLength={60}
              defaultValue={initial?.city || 'Barretos'}
            />
          </label>
        </div>
        {withPassword && <PasswordInput label="Crie uma senha" />}
      </fieldset>
      <fieldset>
        <legend>Veículo</legend>
        <label>
          Marca e modelo
          <input
            name="car"
            required
            minLength={2}
            maxLength={60}
            defaultValue={initial?.car}
            placeholder="Ex.: Chevrolet Onix"
          />
        </label>
        <div className="three-fields">
          <label>
            Ano
            <input
              name="carYear"
              type="number"
              inputMode="numeric"
              required
              min={1980}
              max={new Date().getFullYear() + 1}
              defaultValue={initial?.carYear ?? ''}
              placeholder="2021"
            />
          </label>
          <label>
            Cor
            <input
              name="carColor"
              required
              minLength={3}
              maxLength={30}
              defaultValue={initial?.carColor}
              placeholder="Branco"
            />
          </label>
          <label>
            Placa
            <input
              name="plate"
              className="plate"
              required
              minLength={7}
              maxLength={8}
              defaultValue={initial?.plate}
              placeholder="ABC1D23"
              autoComplete="off"
            />
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Trabalho</legend>
        <div className="field-label">Plataformas em que trabalha</div>
        <Chips label="Plataformas" options={known} value={platforms} set={setPlatforms} />
        <label>
          Outras plataformas <span>(opcional, separe por vírgula)</span>
          <input
            name="other"
            maxLength={90}
            defaultValue={initial?.platforms.filter((p) => !known.includes(p)).join(', ')}
          />
        </label>
        <div className="field-label">Períodos em que costuma trabalhar</div>
        <Chips label="Períodos" options={periodOptions} value={periods} set={setPeriods} />
      </fieldset>
      <fieldset>
        <legend>Comprovação</legend>
        <PhotoField
          label="Selfie atualizada"
          hint="Rosto visível, sem boné e sem óculos escuros. Será a sua foto no app."
          file={selfie}
          set={setSelfie}
          camera={!admin}
          saved={has.selfie}
          fail={setError}
        />
        <PhotoField
          label="Print do perfil público da Uber"
          hint="Precisa mostrar o nome, o total de viagens e o tempo de Uber."
          file={proof}
          set={setProof}
          saved={has.proof}
          fail={setError}
        />
      </fieldset>
      {role && (
        <label>
          Nível de acesso
          <select name="role" defaultValue={role} disabled={lockRole}>
            {Object.entries(roles).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {(!admin || creating) && (
        <label className="check-field consent">
          <input type="checkbox" name="consent" required />
          <span>
            {admin
              ? 'O motorista autorizou o uso destes dados e fotos na comunidade.'
              : 'Autorizo o uso destes dados e fotos para analisar minha entrada e me identificar na comunidade. Placa, e-mail, print e selfie original só são vistos pelos administradores. Alarmes, relatos e acessos ficam registrados com data, horário e aparelho.'}
          </span>
        </label>
      )}
      <ErrorLine>{error}</ErrorLine>
      <SendButton busy={busy}>{busy ? 'Enviando...' : button}</SendButton>
    </form>
  );
}

function Shell({
  title,
  text,
  wide,
  install,
  children,
}: {
  title: string;
  text: string;
  wide?: boolean;
  install: InstallInfo;
  children: ReactNode;
}) {
  const [show, setShow] = useState(false);
  return (
    <main className={`access-page${wide ? ' roomy-access' : ''}`}>
      <div className="access-container">
        <img className="access-logo" src="/marca.svg" alt="Motora Barretos" />
        <section className="surface access-form">
          <h1>{title}</h1>
          <p className="secondary">{text}</p>
          {children}
        </section>
        {!install.installed && (
          <button className="see" onClick={() => setShow(true)}>
            <Download size={18} /> Instalar app
          </button>
        )}
      </div>
      {show && (
        <Modal title="Instalar app" close={() => setShow(false)}>
          <Instructions info={install} />
        </Modal>
      )}
    </main>
  );
}
type Screen = { install: InstallInfo; signIn: SignIn };
function Setup({ ready, install, signIn }: Screen & { ready: boolean }) {
  const { busy, error, run } = useSender();
  function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const password = String(new FormData(e.currentTarget).get('password'));
    void run(async () => {
      const fields = { op: 'setup', code: get('code'), name: get('name'), email: get('email'), password };
      await signIn((await accountAction(fields)).token);
    });
  }
  return (
    <Shell title="Primeiro acesso" text="Crie a conta do administrador principal." install={install}>
      {!ready && (
        <p className="form-error session-note">
          Falta criar a variável ADMIN_CODE na Vercel e publicar de novo. Veja o passo 5 do guia de
          publicação.
        </p>
      )}
      <form className="fields" onSubmit={submit}>
        <label>
          Código do primeiro acesso
          <input
            name="code"
            required
            maxLength={128}
            autoComplete="off"
            placeholder="Valor da variável ADMIN_CODE"
          />
        </label>
        <label>
          Nome e sobrenome
          <input name="name" required minLength={5} maxLength={60} autoComplete="name" />
        </label>
        <label>
          E-mail
          <input name="email" type="email" required maxLength={200} autoComplete="email" />
        </label>
        <PasswordInput label="Crie uma senha" />
        <ErrorLine>{error}</ErrorLine>
        <SendButton busy={busy}>Criar administrador</SendButton>
        <p className="secondary">Esta tela some para sempre depois que o administrador é criado.</p>
      </form>
    </Shell>
  );
}
function InviteCode({ found }: { found: (invite: { code: string; name: string }) => void }) {
  const { busy, error, run } = useSender();
  function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    void run(async () => {
      // Aceita o código ou o link inteiro colado.
      const code = get('code').split('convite=').pop() || '';
      found(await request(`/api/cadastro?convite=${encodeURIComponent(code)}`));
    });
  }
  return (
    <form className="fields" onSubmit={submit}>
      <label>
        Código ou link do convite
        <input
          name="code"
          required
          maxLength={200}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABCDE-12345"
        />
      </label>
      <ErrorLine>{error}</ErrorLine>
      <SendButton busy={busy}>Continuar</SendButton>
    </form>
  );
}
function Login({ signIn }: { signIn: SignIn }) {
  const { busy, error, run } = useSender();
  function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const password = String(new FormData(e.currentTarget).get('password'));
    void run(async () => {
      await signIn((await accountAction({ op: 'login', email: get('email'), password })).token);
    });
  }
  return (
    <form className="fields" onSubmit={submit}>
      <label>
        E-mail
        <input
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          placeholder="seu@email.com"
        />
      </label>
      <PasswordInput label="Senha" current />
      <ErrorLine>{error}</ErrorLine>
      <SendButton busy={busy}>Entrar</SendButton>
      <p className="secondary">Esqueceu a senha? Peça uma senha provisória a um administrador.</p>
    </form>
  );
}
export function Access({
  options,
  setup,
  install,
  signIn,
  ended,
}: Screen & { options: AccountOptions; setup: boolean; ended: boolean }) {
  const [invite, setInvite] = useState(options.invite);
  const [mode, setMode] = useState<'login' | 'codigo' | 'ficha'>(options.invite ? 'ficha' : 'login');
  if (setup) return <Setup ready={options.setupReady} install={install} signIn={signIn} />;
  if (mode === 'ficha' && invite)
    return (
      <Shell
        wide
        title="Peça para entrar"
        text={`Convite de ${invite.name}. Um administrador vai conferir seus dados antes de liberar o acesso.`}
        install={install}
      >
        <FichaForm
          by="motorista"
          withPassword
          button="Enviar para análise"
          submit={async ({ data, selfie, proof }) => {
            const result = await sendForm<{ token?: string }>(
              '/api/cadastro',
              { op: 'apply', code: invite.code, ...data },
              { selfie, proof },
            );
            await signIn(result.token);
          }}
        />
        <button type="button" className="account-swap" onClick={() => setMode('login')}>
          Já é cadastrado? <strong>Entrar</strong>
        </button>
      </Shell>
    );
  return (
    <Shell
      title={mode === 'codigo' ? 'Entrar com convite' : 'Acesse a comunidade'}
      text={
        mode === 'codigo'
          ? 'Peça o convite a um motorista que já participa.'
          : 'Comunidade privada de motoristas de aplicativo de Barretos.'
      }
      install={install}
    >
      {ended && (
        <p className="form-error session-note" role="status">
          Sua sessão terminou. Entre novamente.
        </p>
      )}
      {mode === 'codigo' ? (
        <InviteCode
          found={(value) => {
            setInvite(value);
            setMode('ficha');
          }}
        />
      ) : (
        <Login signIn={signIn} />
      )}
      <button
        type="button"
        className="button ghost wide"
        onClick={() => setMode(mode === 'codigo' ? 'login' : invite ? 'ficha' : 'codigo')}
      >
        {mode === 'codigo' ? 'Já tenho conta' : 'Tenho um convite'}
        {mode === 'codigo' ? <ArrowRight size={17} /> : <Ticket size={17} />}
      </button>
    </Shell>
  );
}

export function PasswordForm({ temporary, done }: { temporary?: boolean; done: SignIn }) {
  const { busy, error, run } = useSender();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const fields = { op: 'password', old: String(form.get('old')), password: String(form.get('password')) };
    void run(async () => {
      await done((await accountAction(fields)).token);
    });
  }
  return (
    <form className="fields" onSubmit={submit}>
      <PasswordInput name="old" label={temporary ? 'Senha provisória' : 'Senha atual'} current />
      <PasswordInput label="Nova senha" />
      <ErrorLine>{error}</ErrorLine>
      <SendButton busy={busy}>Salvar nova senha</SendButton>
    </form>
  );
}
/** Quem entrou com senha, mas ainda não pode ver a comunidade. */
export function Waiting({ gate, install, signIn, signOut }: Screen & { gate: Gate; signOut: () => void }) {
  const { busy, error, run } = useSender();
  const waiting = gate.state === 'pendente';
  useEffect(() => {
    if (!waiting) return;
    // Enquanto a tela estiver visível, verifica sozinho se um administrador já respondeu.
    const timer = setInterval(() => {
      if (!document.hidden) void signIn().catch(() => {});
    }, 20000);
    return () => clearInterval(timer);
  }, [waiting, signIn]);
  const leave = (
    <button
      type="button"
      className="account-swap"
      onClick={() => void accountAction({ op: 'logout' }).then(signOut, signOut)}
    >
      <LogOut size={15} /> Sair
    </button>
  );
  if (gate.state === 'senha')
    return (
      <Shell
        title="Crie sua senha"
        text={`Olá, ${gate.name}. Troque a senha provisória para continuar.`}
        install={install}
      >
        <PasswordForm temporary done={signIn} />
        <p className="secondary icon-note">
          <KeyRound size={16} /> A partir daqui, só você saberá a sua senha.
        </p>
        {leave}
      </Shell>
    );
  if (waiting)
    return (
      <Shell title="Cadastro em análise" text={`${gate.name}, recebemos seus dados.`} install={install}>
        <div className="waiting-box">
          <Clock3 size={34} />
          <p>
            Um administrador vai conferir sua ficha. Quando for aprovada, esta tela abre a comunidade
            sozinha. Você pode fechar e voltar depois com seu e-mail e senha.
          </p>
        </div>
        <ErrorLine>{error}</ErrorLine>
        <button className="button wide" disabled={busy} onClick={() => void run(() => signIn())}>
          {busy ? <LoaderCircle size={18} className="spin" /> : <ShieldCheck size={18} />}
          Verificar agora
        </button>
        {leave}
      </Shell>
    );
  return (
    <Shell
      wide
      title="Cadastro precisa de correção"
      text={`${gate.name}, ajuste os dados e envie de novo.`}
      install={install}
    >
      <div className="refusal">
        <X size={18} />
        <span>
          <strong>Motivo informado pelo administrador</strong>
          {gate.note}
        </span>
      </div>
      <FichaForm
        by="motorista"
        initial={gate.ficha}
        saved
        button="Reenviar para análise"
        submit={async ({ data, selfie, proof }) => {
          await sendForm('/api/cadastro', { op: 'resend', ...data }, { selfie, proof });
          await signIn();
        }}
      />
      {leave}
    </Shell>
  );
}
