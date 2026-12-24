// Área do administrador: pendentes, fichas, senhas e registros.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  KeyRound,
  LoaderCircle,
  PencilLine,
  ScrollText,
  Trash2,
  UserPlus,
  UserRoundCheck,
  X,
} from 'lucide-react';
import {
  day,
  missingFields,
  normalize,
  roles,
  since,
  stamp,
  type AuditEntry,
  type DriverFile,
} from '@/lib/model';
import { copy, errorText, request, sendForm, useApp } from './core';
import { SearchBox } from './navigation';
import { Avatar, Empty, MediaImg, Tabs } from './shared';
import { FichaForm } from './cadastro';

const statusLabel = (d: DriverFile) =>
  d.status === 'pendente'
    ? 'Em análise'
    : d.status === 'recusado'
      ? 'Correção pedida'
      : d.blocked
        ? 'Suspenso'
        : missingFields(d).length
          ? 'Ficha incompleta'
          : 'Ativo';
function StatusTag({ driver: d }: { driver: DriverFile }) {
  const label = statusLabel(d);
  const tone = label === 'Ativo' ? 'done' : label === 'Suspenso' ? 'danger' : 'warn';
  return <span className={`state-tag ${tone}`}>{label}</span>;
}
/** Envia uma ação administrativa e atualiza a comunidade em seguida. */
function useAdmin() {
  const { reload, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async <T,>(data: object, message?: string) => {
      setBusy(true);
      try {
        const result = await sendForm<T>('/api/admin', data);
        await reload();
        if (message) toast(message);
        return result;
      } catch (e) {
        toast(errorText(e), true);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [reload, toast],
  );
  return { busy, run };
}
/** A senha provisória aparece uma única vez, para o administrador repassar ao motorista. */
function TemporaryPassword({
  email,
  password,
  close,
}: {
  email: string;
  password: string;
  close: () => void;
}) {
  const { toast } = useApp();
  const text = `Motora Barretos\nSite: ${location.origin}\nE-mail: ${email}\nSenha provisória: ${password}\nNo primeiro acesso você vai criar a sua própria senha.`;
  return (
    <div className="surface password-card" role="status">
      <strong>Senha provisória de {email}</strong>
      <code>{password}</code>
      <p className="secondary">
        Copie agora: ela não será mostrada de novo. Envie somente ao próprio motorista.
      </p>
      <div className="button-row wrapping">
        <button className="button" onClick={() => void copy(text, toast, 'Mensagem copiada')}>
          <Copy size={17} />
          Copiar mensagem pronta
        </button>
        <button className="button ghost" onClick={close}>
          Já copiei
        </button>
      </div>
    </div>
  );
}
const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children || <em>Não informado</em>}</dd>
  </div>
);
function DriverPage({ driver: d, refresh }: { driver: DriverFile; refresh: () => Promise<void> }) {
  const { data, go, open, reload, toast } = useApp();
  const { busy, run } = useAdmin();
  const [mode, setMode] = useState<'ver' | 'editar' | 'recusar'>('ver');
  const [password, setPassword] = useState('');
  const self = d.id === data.me.id;
  const act = async (fields: object, message: string) => {
    if (await run({ id: d.id, ...fields }, message)) {
      setMode('ver');
      await refresh();
    }
  };
  const ask = (title: string, text: string, label: string, confirm: () => Promise<void>) =>
    open({ kind: 'confirm', title, text, label, confirm: async () => (open(null), confirm()) });
  function refuse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get('note')).trim();
    void act({ op: 'refuse', note }, 'Correção pedida ao motorista');
  }
  if (mode === 'editar')
    return (
      <div className="surface detail-page">
        <div className="spread form-title">
          <h2>Editar ficha</h2>
          <button className="icon-button" aria-label="Cancelar edição" onClick={() => setMode('ver')}>
            <X size={20} />
          </button>
        </div>
        <FichaForm
          by="admin"
          initial={d}
          saved={{ selfie: !!d.selfie, proof: !!d.proof }}
          role={d.role}
          lockRole={self}
          button="Salvar ficha"
          submit={async ({ data: ficha, selfie, proof }) => {
            await sendForm('/api/admin', { op: 'update', id: d.id, ...ficha }, { selfie, proof });
            await Promise.all([refresh(), reload()]);
            setMode('ver');
            toast('Ficha atualizada');
          }}
        />
      </div>
    );
  return (
    <>
      {password && <TemporaryPassword email={d.email} password={password} close={() => setPassword('')} />}
      <div className="surface detail-page detail">
        <div className="group-title">
          <Avatar src={d.avatar} name={d.name} size={64} />
          <div>
            <h2>{d.name}</h2>
            <small>
              {roles[d.role]} · {d.email}
            </small>
          </div>
        </div>
        <StatusTag driver={d} />
        {d.reviewNote && (
          <div className="refusal">
            <X size={18} />
            <span>
              <strong>Correção pedida</strong>
              {d.reviewNote}
            </span>
          </div>
        )}
        <dl className="ficha">
          <Fact label="Cidade">{d.city}</Fact>
          <Fact label="Veículo">{d.car}</Fact>
          <Fact label="Ano e cor">{[d.carYear, d.carColor].filter(Boolean).join(' · ')}</Fact>
          <Fact label="Placa">{d.plate}</Fact>
          <Fact label="Plataformas">{d.platforms.join(', ')}</Fact>
          <Fact label="Períodos">{d.periods.join(', ')}</Fact>
          <Fact label="Convidado por">{d.invitedByName || 'Primeiro acesso'}</Fact>
          <Fact label="Cadastro enviado em">{stamp(d.created)}</Fact>
          {d.photosAt && <Fact label="Fotos enviadas em">{stamp(d.photosAt)}</Fact>}
          {d.consentAt && <Fact label="Autorização de dados em">{stamp(d.consentAt)}</Fact>}
          {d.reviewedAt && (
            <Fact label="Última análise">
              {stamp(d.reviewedAt)}, por {d.reviewedByName}
            </Fact>
          )}
          {d.status === 'aprovado' && <Fact label="Último uso">{stamp(d.lastSeen)}</Fact>}
        </dl>
        <div className="proof-grid">
          {(
            [
              ['Selfie', d.selfie],
              ['Print da Uber', d.proof],
            ] as const
          ).map(([label, url]) => (
            <div key={label}>
              <strong>{label}</strong>
              {url ? (
                <button aria-label={`Ampliar ${label}`} onClick={() => open({ kind: 'image', url })}>
                  <MediaImg src={url} alt={label} />
                </button>
              ) : (
                <p className="secondary">Não enviado</p>
              )}
            </div>
          ))}
        </div>
        {mode === 'recusar' ? (
          <form className="fields" onSubmit={refuse}>
            <label>
              O que o motorista precisa corrigir?
              <textarea
                name="note"
                required
                minLength={5}
                maxLength={500}
                rows={3}
                autoFocus
                placeholder="Ex.: o print não mostra o tempo de Uber."
              />
            </label>
            <div className="button-row end">
              <button type="button" className="button ghost" onClick={() => setMode('ver')}>
                Cancelar
              </button>
              <button className="button danger" disabled={busy}>
                Enviar pedido
              </button>
            </div>
          </form>
        ) : (
          d.status !== 'aprovado' && (
            <div className="decision">
              <button
                className="button"
                disabled={busy}
                onClick={() => void act({ op: 'approve' }, 'Motorista aprovado')}
              >
                {busy ? <LoaderCircle size={18} className="spin" /> : <Check size={18} />}
                Aprovar entrada
              </button>
              {d.status === 'pendente' && (
                <button className="button ghost" disabled={busy} onClick={() => setMode('recusar')}>
                  <X size={18} />
                  Recusar ou pedir correção
                </button>
              )}
            </div>
          )
        )}
        <div className="link-list">
          <button onClick={() => setMode('editar')}>
            <PencilLine />
            Editar ficha e nível de acesso
          </button>
          {!self && d.status === 'aprovado' && (
            <>
              <button
                disabled={busy}
                onClick={() =>
                  ask(
                    'Gerar senha provisória?',
                    `${d.name} sairá de todos os aparelhos e usará a nova senha para entrar.`,
                    'Gerar senha',
                    async () => {
                      const result = await run<{ password: string }>({ op: 'password', id: d.id });
                      if (result) setPassword(result.password);
                      await refresh();
                    },
                  )
                }
              >
                <KeyRound />
                Gerar senha provisória
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  ask(
                    d.blocked ? 'Reativar acesso?' : 'Suspender acesso?',
                    d.blocked
                      ? `${d.name} voltará a acessar a comunidade.`
                      : `${d.name} sairá agora e não conseguirá entrar até ser reativado. Nada é apagado.`,
                    d.blocked ? 'Reativar' : 'Suspender',
                    () =>
                      act(
                        { op: 'block', on: !d.blocked },
                        d.blocked ? 'Acesso reativado' : 'Acesso suspenso',
                      ),
                  )
                }
              >
                {d.blocked ? <UserRoundCheck /> : <Ban />}
                {d.blocked ? 'Reativar acesso' : 'Suspender acesso'}
              </button>
            </>
          )}
          {!self && (
            <button
              className="red"
              disabled={busy}
              onClick={() =>
                ask(
                  'Remover definitivamente?',
                  `A ficha, as fotos, as mensagens e as publicações de ${d.name} serão apagadas. Alarmes, relatos e registros permanecem com o nome. Para bloquear sem apagar, use Suspender.`,
                  'Remover',
                  async () => {
                    if (await run({ op: 'remove', id: d.id }, 'Motorista removido')) {
                      await refresh();
                      go('admin');
                    }
                  },
                )
              }
            >
              <Trash2 />
              Remover motorista
            </button>
          )}
        </div>
      </div>
    </>
  );
}
function AuditLog() {
  const { data, toast } = useApp();
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [q, set] = useState('');
  useEffect(() => {
    let active = true;
    request<AuditEntry[]>('/api/admin?ver=registros')
      .then((list) => {
        if (!active) return;
        setRows((old) =>
          old && old.length > list.length
            ? [...list, ...old.filter((o) => o.id < (list.at(-1)?.id ?? 0))]
            : list,
        );
        setMore((old) => old || list.length === 80);
      })
      .catch((e) => active && toast(errorText(e), true));
    return () => {
      active = false;
    };
  }, [data.rev, toast]);
  async function older() {
    if (!rows?.length) return;
    setBusy(true);
    try {
      const list = await request<AuditEntry[]>(`/api/admin?ver=registros&antes=${rows.at(-1)!.id}`);
      setRows([...rows, ...list]);
      setMore(list.length === 80);
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    try {
      const list = await request<AuditEntry[]>('/api/admin?ver=registros&limite=5000');
      // Aspas duplicadas e apóstrofo inicial impedem que a planilha execute textos como fórmulas.
      const cell = (value: unknown) =>
        `"${String(value ?? '')
          .replace(/^[=+\-@\t]/, "'$&")
          .replace(/"/g, '""')}"`;
      const lines = [
        ['Número', 'Data e horário', 'Quem fez', 'Ação', 'Sobre', 'Detalhes', 'IP', 'Aparelho'],
        ...list.map((r) => [r.id, stamp(r.at), r.actorName, r.action, r.target, r.details, r.ip, r.device]),
      ];
      const file = new Blob(['\ufeff', lines.map((l) => l.map(cell).join(';')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = `registros-motora-${day(Date.now())}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      if (list.length === 5000) toast('A planilha traz os 5.000 registros mais recentes.');
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setBusy(false);
    }
  }
  const list = rows?.filter((r) =>
    normalize(`${r.actorName} ${r.action} ${r.target} ${r.details}`).includes(normalize(q)),
  );
  return (
    <>
      <div className="toolbar">
        <SearchBox value={q} set={set} placeholder="Nome, ação ou local" />
        <button className="button ghost small" disabled={busy} onClick={save}>
          <Download size={17} />
          Baixar planilha
        </button>
      </div>
      <div className="surface audit-list">
        {list?.map((r) => (
          <details key={r.id}>
            <summary>
              <span>
                <strong>{r.actorName}</strong> {r.action.charAt(0).toLowerCase() + r.action.slice(1)}
                {r.target && r.target !== r.actorName && `: ${r.target}`}
              </span>
              <time>{stamp(r.at)}</time>
            </summary>
            <p>{r.details || 'Sem outros detalhes.'}</p>
            <small>
              Registro nº {r.id} · IP {r.ip || 'não informado'} · {r.device || 'aparelho não informado'}
            </small>
          </details>
        ))}
        {!rows && (
          <div className="loading">
            <LoaderCircle className="spin" />
          </div>
        )}
        {rows && !list?.length && <Empty icon={ScrollText} title="Nenhum registro encontrado" />}
      </div>
      {more && (
        <button className="button ghost" disabled={busy} onClick={older}>
          Carregar registros mais antigos
        </button>
      )}
    </>
  );
}
export function Admin() {
  const { data, id, go, toast, reload } = useApp();
  const [list, setList] = useState<DriverFile[] | null>(null);
  const [tab, setTab] = useState<'Pendentes' | 'Motoristas' | 'Registros'>(
    data.pending ? 'Pendentes' : 'Motoristas',
  );
  const [q, set] = useState('');
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const admin = data.me.role === 'admin';
  const refresh = useCallback(async () => {
    try {
      setList(await request<DriverFile[]>('/api/admin'));
    } catch (e) {
      toast(errorText(e), true);
    }
  }, [toast]);
  useEffect(() => {
    if (admin) void Promise.resolve().then(refresh);
  }, [admin, data.rev, refresh]);
  if (!admin)
    return (
      <Empty icon={Ban} title="Área restrita" text="Somente administradores podem abrir esta página." />
    );
  if (id) {
    const driver = list?.find((d) => d.id === id);
    return (
      <section className="single">
        <button className="back-link" onClick={() => go('admin')}>
          <ArrowLeft size={18} />
          Administração
        </button>
        {id === 'novo' ? (
          <div className="surface detail-page">
            <h2 className="form-title">Cadastrar motorista</h2>
            <FichaForm
              by="admin"
              role="motorista"
              button="Cadastrar e gerar senha"
              submit={async ({ data: ficha, selfie, proof }) => {
                const result = await sendForm<{ password: string }>(
                  '/api/admin',
                  { op: 'create', ...ficha },
                  { selfie, proof },
                );
                setCreated({ email: String(ficha.email), password: result.password });
                await Promise.all([refresh(), reload()]);
                setTab('Motoristas');
                go('admin');
              }}
            />
          </div>
        ) : driver ? (
          <DriverPage key={driver.id} driver={driver} refresh={refresh} />
        ) : list ? (
          <Empty icon={Ban} title="Motorista não encontrado" />
        ) : (
          <div className="loading">
            <LoaderCircle className="spin" />
          </div>
        )}
      </section>
    );
  }
  const waiting = list?.filter((d) => d.status !== 'aprovado') || [];
  const shown = (tab === 'Pendentes' ? waiting : list?.filter((d) => d.status === 'aprovado') || []).filter(
    (d) => normalize(`${d.name} ${d.email} ${d.car} ${d.plate} ${d.city}`).includes(normalize(q)),
  );
  return (
    <section className="collection">
      {created && <TemporaryPassword {...created} close={() => setCreated(null)} />}
      <div className="toolbar">
        <Tabs items={['Pendentes', 'Motoristas', 'Registros'] as const} value={tab} select={setTab} />
        <button className="button small" onClick={() => go('admin', 'novo')}>
          <UserPlus size={17} />
          Cadastrar motorista
        </button>
      </div>
      {tab === 'Registros' ? (
        <AuditLog />
      ) : (
        <>
          <SearchBox value={q} set={set} placeholder="Nome, placa, e-mail ou veículo" />
          <div className="surface record-list">
            {shown.map((d) => (
              <button key={d.id} onClick={() => go('admin', d.id)}>
                <Avatar src={d.avatar} name={d.name} size={46} />
                <span className="record-copy">
                  <strong>{d.name}</strong>
                  <small>
                    {[d.car, d.carColor, d.plate].filter(Boolean).join(' · ') || 'Sem dados do veículo'}
                  </small>
                  <small>
                    {tab === 'Pendentes'
                      ? `${since(d.created, data.now)} · convite de ${d.invitedByName}`
                      : `${roles[d.role]}${d.city ? ` · ${d.city}` : ''}`}
                  </small>
                </span>
                <StatusTag driver={d} />
              </button>
            ))}
            {!list ? (
              <div className="loading">
                <LoaderCircle className="spin" />
              </div>
            ) : (
              !shown.length && (
                <Empty
                  icon={UserRoundCheck}
                  title={tab === 'Pendentes' ? 'Nenhum cadastro aguardando' : 'Nenhum motorista encontrado'}
                />
              )
            )}
          </div>
        </>
      )}
    </section>
  );
}
