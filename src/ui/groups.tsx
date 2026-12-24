// Grupos, lista de motoristas e perfil.
import { useState, type FormEvent } from 'react';
import {
  CalendarPlus,
  CarFront,
  ChevronRight,
  LogOut,
  MessageCircleMore,
  PencilLine,
  Plus,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { moderator, normalize, roles, type Person } from '@/lib/model';
import { useApp } from './core';
import {
  Add,
  Empty,
  Face,
  formFields,
  ImagePicker,
  Modal,
  Name,
  RoomFace,
  Stack,
  Submit,
  Tabs,
  MediaImg,
} from './shared';
import { SearchBox } from './navigation';

export function Groups() {
  const { groups, open, person, go } = useApp();
  const [filter, setFilter] = useState('Todos');
  const [q, set] = useState('');
  const list = groups.filter(
    (g) =>
      (filter === 'Todos' || (filter === 'Meus grupos' ? g.joined : !g.joined)) &&
      normalize(g.name + ' ' + g.description).includes(normalize(q)),
  );
  return (
    <div className="collection">
      <div className="toolbar">
        <Tabs items={['Todos', 'Meus grupos', 'Explorar']} value={filter} select={setFilter} />
        <Add label="Criar grupo" onClick={() => open({ kind: 'newGroup' })} />
      </div>
      <SearchBox value={q} set={set} placeholder="Buscar grupos" />
      <div className="card-grid">
        {list.map((g) => (
          <article key={g.id} className="surface group-card">
            <button onClick={() => open({ kind: 'group', id: g.id })} className="group-top">
              <span className="group-cover">
                {g.photo ? <MediaImg src={g.photo} /> : <UsersRound size={50} />}
              </span>
              <strong>{g.name}</strong>
              <span className="secondary">{g.description || 'Grupo de motoristas de Barretos'}</span>
              <span className="participants">
                <Stack people={g.memberIds.map(person)} take={3} size={27} />
                {g.memberIds.length} {g.memberIds.length === 1 ? 'membro' : 'membros'}
              </span>
            </button>
            <button
              className={`button wide${g.joined ? ' ghost' : ''}`}
              onClick={() => (g.joined ? go('conversas', g.id) : open({ kind: 'group', id: g.id }))}
            >
              {g.joined ? (
                <>
                  <MessageCircleMore size={18} />
                  Conversar
                </>
              ) : (
                <>
                  <Plus size={18} />
                  Entrar no grupo
                </>
              )}
            </button>
          </article>
        ))}
      </div>
      {!list.length && (
        <Empty
          icon={UsersRound}
          title="Nenhum grupo encontrado"
          text="Tente outro filtro ou crie um grupo."
        />
      )}
    </div>
  );
}
export function CreateGroup() {
  const { change, open, toast } = useApp();
  const [file, set] = useState<File | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const result = await change({ op: 'group', name: get('name'), description: get('description') }, file);
    if (result?.id) {
      open({ kind: 'group', id: result.id });
      toast('Grupo criado');
    }
  }
  return (
    <Modal title="Criar grupo" close={() => open(null)}>
      <form className="fields" onSubmit={submit}>
        <p className="secondary">
          Qualquer motorista da comunidade poderá entrar e participar da conversa.
        </p>
        <label>
          Nome do grupo
          <input
            data-focus
            name="name"
            minLength={3}
            maxLength={50}
            placeholder="Ex.: Motoristas do Centro"
            required
          />
        </label>
        <label>
          Descrição
          <textarea
            name="description"
            maxLength={350}
            rows={3}
            placeholder="Sobre o que vocês vão conversar?"
          />
        </label>
        <ImagePicker label="Adicionar capa do grupo" file={file} set={set} />
        <Submit>Criar grupo</Submit>
      </form>
    </Modal>
  );
}
export function GroupDetail({ id }: { id: string }) {
  const { data, open, change, go, person, groups, working, toast } = useApp();
  const [show, setShow] = useState(false);
  const g = groups.find((r) => r.id === id);
  const close = () => open(null);
  if (!g)
    return (
      <Modal title="Grupo" close={close}>
        <Empty icon={UsersRound} title="Grupo indisponível" />
      </Modal>
    );
  const confirm = (remove: boolean) =>
    open({
      kind: 'confirm',
      title: remove ? 'Excluir este grupo?' : 'Sair do grupo?',
      text: remove
        ? 'O grupo e todas as mensagens serão removidos para os participantes.'
        : 'Você deixará de receber mensagens. Pode voltar pelo menu Grupos.',
      label: remove ? 'Excluir grupo' : 'Sair',
      confirm: async () => {
        if (await change(remove ? { op: 'removeGroup', id } : { op: 'join', id, on: false })) {
          go('grupos');
          toast(remove ? 'Grupo excluído' : 'Você saiu do grupo');
        }
      },
    });
  const enter = async () => {
    if (g.joined || (await change({ op: 'join', id, on: true }))) go('conversas', id);
  };
  const appointments = data.activities.filter((a) => a.start > data.now && a.roomId === id);
  return (
    <Modal title="Sobre o grupo" close={close}>
      <div className="detail">
        <div className="group-title">
          <RoomFace room={g} size={68} />
          <div>
            <h2>{g.name}</h2>
            <small>Criado por {person(g.ownerId).name}</small>
          </div>
        </div>
        {g.description && <p className="detail-body">{g.description}</p>}
        <button className="people-toggle" onClick={() => setShow(!show)}>
          <Stack people={g.memberIds.map(person)} size={29} />
          {g.memberIds.length} {g.memberIds.length === 1 ? 'membro' : 'membros'}
          <ChevronRight size={16} />
        </button>
        {show && (
          <div className="mini-people">
            {g.memberIds.map((uid) => (
              <button className="result" key={uid} onClick={() => open({ kind: 'person', id: uid })}>
                <Face user={person(uid)} size={34} live />
                <Name user={person(uid)} />
              </button>
            ))}
          </div>
        )}
        {appointments.length > 0 && (
          <div className="group-meetings">
            <h3>Na agenda</h3>
            {appointments.map((a) => (
              <button key={a.id} className="result" onClick={() => open({ kind: 'activity', id: a.id })}>
                {a.title}
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        )}
        <button className="button" disabled={working} onClick={enter}>
          <MessageCircleMore size={18} />
          {g.joined ? 'Abrir conversa' : 'Entrar no grupo'}
        </button>
        {g.joined && (
          <button
            className="button ghost"
            onClick={() => open({ kind: 'newActivity', type: 'reuniao', group: g.id })}
          >
            <CalendarPlus size={18} />
            Agendar reunião
          </button>
        )}
        {id !== 'geral' && (
          <div className="button-row">
            {g.joined && (
              <button className="subtle-link" onClick={() => confirm(false)}>
                <LogOut size={16} />
                Sair do grupo
              </button>
            )}
            {(data.me.id === g.ownerId || moderator(data.me)) && (
              <button className="subtle-link red" onClick={() => confirm(true)}>
                <Trash2 size={16} />
                Excluir grupo
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
function DriverCard({ person: p }: { person: Person }) {
  const { open, change, go, working, data } = useApp();
  async function chat() {
    const r = await change({ op: 'direct', id: p.id });
    if (r?.id) go('conversas', r.id);
  }
  return (
    <div className="surface driver-card">
      <button className="driver-info" onClick={() => open({ kind: 'person', id: p.id })}>
        <Face user={p} size={51} live />
        <span>
          <Name user={p} />
          <small className="ellipsis">
            {p.blocked ? 'Suspenso' : p.id === data.me.id ? 'Meu perfil' : p.car || roles[p.role]}
          </small>
        </span>
      </button>
      {p.id !== data.me.id && !p.blocked && (
        <button
          className="icon-button"
          aria-label={`Conversar com ${p.name}`}
          disabled={working}
          onClick={chat}
        >
          <MessageCircleMore size={20} />
        </button>
      )}
    </div>
  );
}
export function Directory() {
  const { data, id } = useApp();
  const [tab, setTab] = useState(id === 'online' ? 'Online' : 'Todos');
  const [q, set] = useState('');
  const admin = data.me.role === 'admin';
  const list = data.people
    .filter(
      (p) =>
        p.id !== 'central' &&
        (tab === 'Suspensos'
          ? admin && p.blocked
          : !p.blocked && (tab === 'Todos' || (tab === 'Equipe' ? moderator(p) : p.online))) &&
        normalize(p.name + ' ' + p.car).includes(normalize(q)),
    )
    .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  return (
    <div className="collection">
      <div className="toolbar">
        <Tabs
          items={['Todos', 'Online', 'Equipe', ...(admin ? ['Suspensos'] : [])]}
          value={tab}
          select={setTab}
        />
        <small>{list.length} motoristas</small>
      </div>
      <SearchBox placeholder="Buscar por nome ou veículo" value={q} set={set} />
      <div className="card-grid drivers">
        {list.map((p) => (
          <DriverCard key={p.id} person={p} />
        ))}
      </div>
      {!list.length && <Empty icon={CarFront} title="Nenhum motorista encontrado" />}
    </div>
  );
}
export function PersonDetail({ id }: { id: string }) {
  const { data, person, open, change, go, working } = useApp();
  const p = person(id);
  const me = data.me.id === p.id;
  const admin = data.me.role === 'admin' && id !== 'central';
  const known = data.people.some((x) => x.id === id);
  async function chat() {
    const result = await change({ op: 'direct', id });
    if (result?.id) go('conversas', result.id);
  }
  return (
    <Modal title={me ? 'Meu cadastro' : 'Perfil'} close={() => open(null)} small>
      <div className="person-detail">
        <Face user={p} size={94} live />
        <Name user={p} />
        <small>
          {p.blocked ? 'Suspenso' : roles[p.role]}
          {p.online ? ' · Online' : ''}
        </small>
        {p.car && (
          <span className="car-info">
            <CarFront size={18} />
            {[p.car, p.carColor].filter(Boolean).join(' · ')}
          </span>
        )}
        {id !== 'central' && (
          <dl className="ficha">
            {(
              [
                ['Cidade', p.city],
                ['Plataformas', p.platforms.join(', ')],
                ['Períodos', p.periods.join(', ')],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        )}
        {me && !admin && (
          <button className="button wide" onClick={() => open({ kind: 'report', type: 'cadastro' })}>
            <PencilLine size={18} />
            Pedir correção
          </button>
        )}
        {!me && known && id !== 'central' && !p.blocked && (
          <button className="button wide" disabled={working} onClick={chat}>
            <MessageCircleMore size={19} />
            Enviar mensagem
          </button>
        )}
        {id === 'central' && (
          <button className="button wide" onClick={() => go('mural')}>
            Acessar mural
          </button>
        )}
        {admin && known && (
          <button className="button ghost wide" onClick={() => go('admin', id)}>
            <ShieldCheck size={18} />
            Abrir ficha completa
          </button>
        )}
      </div>
    </Modal>
  );
}
