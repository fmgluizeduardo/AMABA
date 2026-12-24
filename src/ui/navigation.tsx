// Menus, cabeçalho, busca e notificações.
import { useState, type ReactNode } from 'react';
import {
  Bell,
  Bookmark,
  CalendarDays,
  CarFront,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ClipboardPenLine,
  Command,
  Download,
  HandHeart,
  House,
  LifeBuoy,
  MapPin,
  Megaphone,
  Menu as MenuIcon,
  MessageCircleMore,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Siren,
  UserPlus,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { alarmKinds, normalize, protocol, since, roles } from '@/lib/model';
import { titles, unseen, useApp, type Page } from './core';
import { Avatar, Empty, Face, Modal, Name, RoomFace } from './shared';

const links: [Page, LucideIcon][] = [
  ['inicio', House],
  ['conversas', MessageCircleMore],
  ['alarmes', Siren],
  ['mural', Megaphone],
  ['grupos', UsersRound],
  ['agenda', CalendarDays],
  ['acoes', HandHeart],
  ['motoristas', CarFront],
  ['relatos', ClipboardPenLine],
];
const adminLink: [Page, LucideIcon] = ['admin', ShieldCheck];
const shortNames: Partial<Record<Page, string>> = { mural: 'Mural', relatos: 'Denúncias' };
function NavItem({
  section,
  icon: Icon,
  bottom = false,
}: {
  section: Page;
  icon: LucideIcon;
  bottom?: boolean;
}) {
  const { page, go, unread, data } = useApp();
  const count = section === 'conversas' ? unread : section === 'admin' ? data.pending : 0;
  const active = page === section || (page === 'salvos' && section === 'mural');
  return (
    <button
      title={titles[section]}
      aria-current={active ? 'page' : undefined}
      className={`nav-item${active ? ' active' : ''}`}
      onClick={() => go(section)}
    >
      <Icon size={21} strokeWidth={active ? 2.35 : 1.85} />
      <span>{(bottom && shortNames[section]) || titles[section]}</span>
      {count > 0 && <b className="count">{count > 99 ? '99+' : count}</b>}
    </button>
  );
}
function MyGroups() {
  const { groups, open, id, go, page } = useApp();
  const joined = groups.filter((r) => r.joined);
  return (
    <div className="my-groups">
      <div className="menu-title">
        <span>Meus grupos</span>
        <button onClick={() => open({ kind: 'newGroup' })} title="Criar grupo" aria-label="Criar grupo">
          <Plus size={17} />
        </button>
      </div>
      {joined.slice(0, 5).map((r) => (
        <button
          className={`side-group${page === 'conversas' && id === r.id ? ' chosen' : ''}`}
          key={r.id}
          title={r.name}
          onClick={() => go('conversas', r.id)}
        >
          <RoomFace room={r} size={31} />
          <span className="ellipsis">{r.name}</span>
          {r.unread > 0 && <i />}
        </button>
      ))}
      {joined.length > 5 && (
        <button className="see side-all" onClick={() => go('grupos')}>
          Ver todos
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}
function InviteButton() {
  const { open } = useApp();
  return (
    <button className="nav-item" title="Convidar motorista" onClick={() => open({ kind: 'invite' })}>
      <UserPlus size={21} strokeWidth={1.85} />
      <span>Convidar motorista</span>
    </button>
  );
}
function InstallButton() {
  const { open, install } = useApp();
  if (install.installed) return null;
  return (
    <button
      className="install-button"
      aria-label="Instalar app"
      title="Instalar app"
      onClick={() => open({ kind: 'install' })}
    >
      <Download size={19} />
      <span>Instalar app</span>
    </button>
  );
}
export function SideBar() {
  const { go, data } = useApp();
  const items = data.me.role === 'admin' ? [...links, adminLink] : links;
  return (
    <aside className="sidebar">
      <button aria-label="Motora Barretos · Início" onClick={() => go('inicio')} className="brand">
        <img src="/marca.svg" alt="Motora Barretos" width={192} height={75} />
        <img className="brand-icon" src="/icone-192.png" alt="" />
      </button>
      <nav className="side-nav" aria-label="Principal">
        {items.map(([key, Icon]) => (
          <NavItem key={key} section={key} icon={Icon} bottom={key === 'relatos'} />
        ))}
      </nav>
      <MyGroups />
      <div className="side-foot">
        <InviteButton />
        <NavItem section="ajuda" icon={LifeBuoy} />
        <NavItem section="configuracoes" icon={Settings} />
        <InstallButton />
      </div>
    </aside>
  );
}
const bottomPages: Page[] = ['inicio', 'conversas', 'alarmes', 'mural', 'salvos'];
export function BottomNav() {
  const { open, page, data } = useApp();
  return (
    <nav className="bottom-nav" aria-label="Navegação">
      <NavItem section="inicio" icon={House} bottom />
      <NavItem section="conversas" icon={MessageCircleMore} bottom />
      <button className="nav-item alarm-nav" onClick={() => open({ kind: 'alarm' })}>
        <i>
          <Siren size={27} />
        </i>
        <span>Alarme</span>
      </button>
      <NavItem section="mural" icon={Megaphone} bottom />
      <button
        className={`nav-item${bottomPages.includes(page) ? '' : ' active'}`}
        onClick={() => open({ kind: 'menu' })}
      >
        <MenuIcon size={22} />
        <span>Menu</span>
        {data.pending > 0 && <b className="count">{data.pending}</b>}
      </button>
    </nav>
  );
}
export function Menu() {
  const { open, data } = useApp();
  return (
    <Modal title="Menu" close={() => open(null)}>
      <div className="more-menu">
        {data.me.role === 'admin' && <NavItem section={adminLink[0]} icon={adminLink[1]} />}
        {links
          .filter(([section]) => !['inicio', 'conversas', 'mural'].includes(section))
          .map(([section, icon]) => (
            <NavItem key={section} section={section} icon={icon} />
          ))}
        <InviteButton />
        <NavItem section="salvos" icon={Bookmark} />
        <NavItem section="ajuda" icon={LifeBuoy} />
        <NavItem section="configuracoes" icon={Settings} />
        <MyGroups />
        <InstallButton />
      </div>
    </Modal>
  );
}
export function Header() {
  const { page, open, data, go } = useApp();
  const me = data.me;
  return (
    <header className="top">
      <div className="top-inner">
        <div className="page-heading">
          <h1 className={page === 'inicio' ? 'home-name' : ''}>{titles[page]}</h1>
          {page === 'inicio' && (
            <>
              <button className="mobile-brand" aria-label="Motora Barretos" onClick={() => go('inicio')}>
                <img src="/marca.svg" alt="Motora Barretos" />
              </button>
              <span className="city">
                <MapPin size={17} /> Barretos, SP
              </span>
            </>
          )}
        </div>
        <div className="header-tools">
          <button className="alarm-top" onClick={() => open({ kind: 'alarm' })}>
            <Siren size={19} />
            <span>Alarme</span>
          </button>
          <button
            className="global-search"
            onClick={() => open({ kind: 'search' })}
            aria-label="Buscar na comunidade"
          >
            <Search size={19} />
            <span>Buscar na comunidade</span>
            <kbd>
              <Command size={12} /> K
            </kbd>
          </button>
          <button
            className="bell"
            onClick={() => open({ kind: 'alerts' })}
            aria-label="Notificações"
            title="Notificações"
          >
            <Bell size={21} />
            {unseen(data) && <i />}
          </button>
          <span className="vertical-rule" />
          <button
            className="profile-link"
            aria-label="Meu perfil"
            onClick={() => open({ kind: 'profile' })}
          >
            <Face user={me} size={43} live />
            <span className="identity">
              <strong className="ellipsis">{me.name}</strong>
              <small>{roles[me.role]}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
export function SearchBox({
  value,
  set,
  placeholder,
  focus = false,
}: {
  value: string;
  set: (s: string) => void;
  placeholder: string;
  focus?: boolean;
}) {
  return (
    <div className="search-field">
      <Search size={18} />
      <input
        data-focus={focus || undefined}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value && (
        <button type="button" aria-label="Limpar busca" onClick={() => set('')}>
          <X size={17} />
        </button>
      )}
    </div>
  );
}
export function Find({ chat }: { chat: boolean }) {
  const { open, data, groups, go, change, working } = useApp();
  const [query, set] = useState('');
  const q = normalize(query);
  const people = data.people
    .filter((p) => p.id !== 'central' && p.id !== data.me.id && !p.blocked && normalize(p.name).includes(q))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  const rooms = groups.filter((r) => normalize(r.name).includes(q));
  const notes = !q || chat ? [] : data.posts.filter((p) => normalize(`${p.title} ${p.body}`).includes(q));
  const events =
    !q || chat
      ? []
      : data.activities.filter((a) => normalize(`${a.title} ${a.description} ${a.place}`).includes(q));
  const direct = async (id: string) => {
    const room = await change({ op: 'direct', id });
    if (room?.id) go('conversas', room.id);
  };
  return (
    <Modal title={chat ? 'Nova conversa' : 'Buscar na comunidade'} close={() => open(null)}>
      <SearchBox
        focus
        placeholder={chat ? 'Motoristas e grupos' : 'Grupos, motoristas, publicações...'}
        value={query}
        set={set}
      />
      <div className="results">
        {chat && (
          <button className="result add-result" onClick={() => open({ kind: 'newGroup' })}>
            <span className="result-icon">
              <Plus />
            </span>
            Criar grupo
          </button>
        )}
        {!rooms.length && !people.length && !notes.length && !events.length && (
          <Empty icon={Search} title="Nenhum resultado" text="Tente usar outras palavras." />
        )}
        {rooms.length > 0 && (
          <>
            <h3>Grupos</h3>
            {rooms.slice(0, q ? 20 : 3).map((r) => (
              <button
                key={r.id}
                className="result"
                onClick={() => (r.joined ? go('conversas', r.id) : open({ kind: 'group', id: r.id }))}
              >
                <RoomFace room={r} size={37} />
                <span className="ellipsis">{r.name}</span>
                <small>{r.memberIds.length} membros</small>
              </button>
            ))}
          </>
        )}
        {notes.length > 0 && (
          <>
            <h3>No mural</h3>
            {notes.slice(0, 12).map((p) => (
              <button key={p.id} className="result" onClick={() => go('mural', p.id)}>
                <span className="result-icon">
                  <Megaphone size={18} />
                </span>
                <span className="ellipsis">{p.title || p.body}</span>
              </button>
            ))}
          </>
        )}
        {events.length > 0 && (
          <>
            <h3>Na agenda</h3>
            {events.slice(0, 12).map((a) => (
              <button key={a.id} className="result" onClick={() => open({ kind: 'activity', id: a.id })}>
                <span className="result-icon">
                  <CalendarDays size={18} />
                </span>
                <span className="ellipsis">{a.title}</span>
              </button>
            ))}
          </>
        )}
        {people.length > 0 && (
          <>
            <h3>Motoristas</h3>
            {people.slice(0, chat || q ? 100 : 6).map((p) => (
              <button
                key={p.id}
                className="result"
                disabled={working}
                onClick={() => (chat ? void direct(p.id) : open({ kind: 'person', id: p.id }))}
              >
                <Face user={p} size={37} live />
                <Name user={p} />
                <small>{chat ? 'Conversar' : roles[p.role]}</small>
              </button>
            ))}
          </>
        )}
      </div>
    </Modal>
  );
}
export function Alerts() {
  const { open, data, go, change, person, chats } = useApp();
  const { me } = data;
  const items: { date: number; label: string; detail: string; image: ReactNode; click: () => void }[] = [];
  data.posts.forEach((p) => {
    if (p.userId !== me.id)
      items.push({
        date: p.created,
        label: person(p.userId).name + ' publicou no mural',
        detail: p.title || p.body,
        image: <Face user={person(p.userId)} size={42} />,
        click: () => go('mural', p.id),
      });
    else
      p.comments
        .filter((c) => c.userId !== me.id)
        .forEach((c) =>
          items.push({
            date: c.created,
            label: person(c.userId).name + ' comentou na sua publicação',
            detail: c.body,
            image: <Face user={person(c.userId)} size={42} />,
            click: () => go('mural', p.id),
          }),
        );
  });
  data.activities
    .filter((a) => a.userId !== me.id)
    .forEach((a) =>
      items.push({
        date: a.created,
        label: 'Novo compromisso na agenda',
        detail: a.title,
        image: (
          <span className="result-icon">
            <CalendarDays size={20} />
          </span>
        ),
        click: () => open({ kind: 'activity', id: a.id }),
      }),
    );
  data.alarms.forEach((a) =>
    items.push({
      date: a.created,
      label: `Alarme: ${a.place}`,
      detail: `${alarmKinds[a.kind]} · acionado por ${a.userName}`,
      image: (
        <span className="result-icon">
          <Siren size={20} />
        </span>
      ),
      click: () => go('alarmes', String(a.id)),
    }),
  );
  data.reports.forEach((r) => {
    const last = r.notes.filter((n) => n.userId !== me.id).at(-1);
    if (last || (me.role === 'admin' && r.userId !== me.id))
      items.push({
        date: last?.created ?? r.created,
        label: last ? `Resposta no relato ${protocol(r.id)}` : `Novo relato ${protocol(r.id)}`,
        detail: r.title,
        image: (
          <span className="result-icon">
            <ClipboardPenLine size={20} />
          </span>
        ),
        click: () => go('relatos', String(r.id)),
      });
  });
  if (data.pending > 0)
    items.push({
      date: data.now,
      label: 'Cadastros aguardando aprovação',
      detail: `${data.pending} na fila de análise`,
      image: (
        <span className="result-icon">
          <UserPlus size={20} />
        </span>
      ),
      click: () => go('admin'),
    });
  chats
    .filter((r) => r.unread > 0 && r.last)
    .forEach((r) =>
      items.push({
        date: r.last!.created,
        label: r.name,
        detail: r.unread === 1 ? '1 mensagem não lida' : `${r.unread} mensagens não lidas`,
        image: <Avatar name={r.name} src={r.photo} size={42} />,
        click: () => go('conversas', r.id),
      }),
    );
  const mark = () => void change({ op: 'alerts' });
  return (
    <Modal title="Notificações" close={() => open(null)}>
      <div className="alerts">
        {items.some((item) => item.date > me.lastAlert) && (
          <button className="see" onClick={mark}>
            <CheckCheck size={17} />
            Marcar todas como lidas
          </button>
        )}
        {items.length === 0 && <Empty icon={Bell} title="Nenhuma notificação" />}
        {items
          .sort((a, b) => b.date - a.date)
          .slice(0, 24)
          .map((item, i) => (
            <button
              key={i}
              className="result alert-item"
              onClick={() => {
                if (item.date > me.lastAlert) mark();
                item.click();
              }}
            >
              {item.image}
              <span className="alert-text">
                <strong>{item.label}</strong>
                <small className="ellipsis">{item.detail}</small>
                <small>{since(item.date, data.now)}</small>
              </span>
              {item.date > me.lastAlert && <i />}
            </button>
          ))}
      </div>
    </Modal>
  );
}
