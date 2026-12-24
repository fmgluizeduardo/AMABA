// Lista de conversas e mensagens.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  CheckCheck,
  CircleAlert,
  Info,
  LoaderCircle,
  MessagesSquare,
  Pause,
  Play,
  Reply,
  Search,
  Siren,
  SquarePen,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import {
  clock,
  datePt,
  day,
  duration,
  first,
  moderator,
  normalize,
  type HistoryPage,
  type Message,
  type Room,
} from '@/lib/model';
import { otherId, request, send, useApp } from './core';
import { useMediaUrl } from './session';
import { Empty, Face, Name, RichText, RoomFace, Tabs, MediaImg } from './shared';
import { SearchBox } from './navigation';
import { ChatRow } from './widgets';
import { Composer, excerpt } from './composer';

export function Chat() {
  const { id, chats, open, go } = useApp();
  const [width, setWidth] = useState(false);
  const [q, setQuery] = useState('');
  const [tab, setTab] = useState('Todas');
  const [original] = useState(chats[0]?.id);
  const current = chats.find((r) => r.id === (id || (width ? original : undefined)));
  const filtered = chats.filter(
    (r) =>
      normalize(r.name).includes(normalize(q)) &&
      (tab === 'Todas' || (tab === 'Não lidas' ? !!r.unread : !r.direct)),
  );
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 901px)');
    const apply = () => setWidth(wide.matches);
    apply();
    wide.addEventListener('change', apply);
    return () => wide.removeEventListener('change', apply);
  }, []);
  return (
    <section className="surface chat-layout">
      <div className="inbox">
        <div className="inbox-tools">
          <div className="spread">
            <SearchBox value={q} set={setQuery} placeholder="Buscar conversa" />
            <button
              className="icon-button new-chat"
              onClick={() => open({ kind: 'newChat' })}
              aria-label="Nova conversa"
              title="Nova conversa"
            >
              <SquarePen size={20} />
            </button>
          </div>
          <Tabs items={['Todas', 'Não lidas', 'Grupos']} value={tab} select={setTab} />
        </div>
        <div className="inbox-list">
          {filtered.length ? (
            filtered.map((r) => <ChatRow key={r.id} room={r} selected={current?.id === r.id} />)
          ) : (
            <Empty icon={MessagesSquare} title={tab === 'Não lidas' ? 'Tudo em dia!' : 'Nenhuma conversa'}>
              <button className="see" onClick={() => open({ kind: 'newChat' })}>
                Iniciar conversa
              </button>
            </Empty>
          )}
        </div>
      </div>
      {current ? (
        <Thread key={current.id} room={current} />
      ) : (
        <div className="thread empty-thread">
          <Empty
            icon={MessagesSquare}
            title={id ? 'Conversa indisponível' : 'Suas conversas'}
            text={
              id
                ? 'Você não participa desta conversa ou ela foi removida.'
                : 'Escolha um grupo ou um motorista para começar a conversar.'
            }
          >
            <button className="button" onClick={() => (id ? go('conversas') : open({ kind: 'newChat' }))}>
              {id ? 'Voltar às conversas' : 'Nova conversa'}
            </button>
          </Empty>
        </div>
      )}
    </section>
  );
}

function Voice({ message: m }: { message: Message }) {
  const source = useMediaUrl(m.file);
  const { toast } = useApp();
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, seek] = useState(0);
  const [end, setEnd] = useState(m.duration);
  const toggle = () => {
    const audio = player.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    document.querySelectorAll('audio').forEach((a) => {
      if (a !== audio) a.pause();
    });
    void audio
      .play()
      .catch(() => toast('Este formato de áudio não pode ser reproduzido neste dispositivo.', true));
  };
  return (
    <div className="voice">
      <audio
        src={source}
        ref={player}
        preload="metadata"
        onDurationChange={(e) => {
          if (isFinite(e.currentTarget.duration)) setEnd(e.currentTarget.duration);
        }}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onEnded={() => {
          setPlaying(false);
          seek(0);
        }}
      />
      <button onClick={toggle} aria-label={playing ? 'Pausar áudio' : 'Reproduzir áudio'}>
        {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
      </button>
      <div className="waveform">
        {Array.from({ length: 34 }, (_, i) => (
          <i
            key={i}
            style={{
              height: 5 + Math.abs(Math.sin((i + m.id) * 107) * Math.cos(i / 5)) * 23,
              opacity: at > 0 && i / 34 <= at / Math.max(at, end) ? 1 : 0.48,
            }}
          />
        ))}
        <input
          aria-label="Posição no áudio"
          type="range"
          min={0}
          max={end || 1}
          step={0.1}
          value={Math.min(at, end || 1)}
          onChange={(e) => {
            if (player.current && end) player.current.currentTime = Number(e.target.value);
          }}
        />
      </div>
      <small>{duration(playing ? at : end)}</small>
    </div>
  );
}
function Bubble({
  m,
  room,
  original,
  respond,
}: {
  m: Message;
  room: Room;
  original?: Message;
  respond: () => void;
}) {
  const { data, person, open, change, toast } = useApp();
  const sender = person(m.userId);
  const own = data.me.id === m.userId;
  const canRemove = own || (!room.direct && (moderator(data.me) || room.ownerId === data.me.id));
  const remove = () =>
    open({
      kind: 'confirm',
      title: 'Apagar mensagem?',
      text: 'A mensagem será apagada para todos nesta conversa.',
      label: 'Apagar',
      confirm: async () => {
        if (await change({ op: 'removeMessage', id: m.id })) {
          open(null);
          toast('Mensagem apagada');
        }
      },
    });
  const seeProfile = () => open({ kind: 'person', id: sender.id });
  return (
    <div className={`message${own ? ' mine' : ''}`} id={`msg-${m.id}`}>
      {!room.direct && !own && (
        <button className="message-face" onClick={seeProfile} aria-label={sender.name}>
          <Face user={sender} size={32} />
        </button>
      )}
      <div className="bubble">
        {!room.direct && !own && (
          <button className="by" onClick={seeProfile}>
            <Name user={sender} />
          </button>
        )}
        {m.replyTo && (
          <button
            className="quote"
            disabled={!original}
            onClick={() =>
              document
                .getElementById(`msg-${m.replyTo}`)
                ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
            }
          >
            {original ? (
              <>
                <b>{person(original.userId).name}</b>
                <span className="ellipsis">{excerpt(original)}</span>
              </>
            ) : (
              'Mensagem anterior indisponível'
            )}
          </button>
        )}
        {m.kind === 'image' && m.file && (
          <button className="msg-image" onClick={() => open({ kind: 'image', url: m.file! })}>
            <MediaImg src={m.file} alt="Foto enviada" />
          </button>
        )}
        {m.kind === 'audio' && <Voice message={m} />}
        <div className="message-text">
          {m.body && <RichText text={m.body} />}
          <time>
            {clock(m.created)} {own && <CheckCheck size={14} />}
          </time>
        </div>
      </div>
      <span className="message-tools">
        <button onClick={respond} title="Responder" aria-label="Responder">
          <Reply size={16} />
        </button>
        {canRemove && (
          <button title="Apagar mensagem" aria-label="Apagar mensagem" onClick={remove}>
            <Trash2 size={15} />
          </button>
        )}
      </span>
    </div>
  );
}
function Thread({ room }: { room: Room }) {
  const { go, person, data, open, reload, typing, toast } = useApp();
  const [items, setItems] = useState<Message[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, fail] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [older, setOlder] = useState(false);
  const [jump, showJump] = useState(false);
  const [reply, setReply] = useState<Message | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const read = useRef(-1);
  const needsScroll = useRef(true);
  const other = room.direct ? person(otherId(room, data.me.id)) : null;
  const roomKey = room.id;
  const counterpart = () => open(other ? { kind: 'person', id: other.id } : { kind: 'group', id: room.id });
  const scrollEnd = useCallback(() => {
    const node = history.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
      showJump(false);
    }
    needsScroll.current = false;
  }, []);
  const path = `/api/community?room=${encodeURIComponent(roomKey)}`;
  const alive = useRef(true);
  const busy = useRef(false);
  const again = useRef(false);
  const firstPage = useRef(true);
  const unread = useRef(room.unread);
  const sync = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    do {
      again.current = false;
      try {
        const { items: latest, more: hasMore } = await request<HistoryPage>(path);
        if (!alive.current) break;
        const node = history.current;
        const scroll =
          needsScroll.current || !node || node.scrollHeight - node.scrollTop - node.clientHeight < 95;
        setItems((previous) =>
          hasMore && latest.length ? [...previous.filter((m) => m.id < latest[0].id), ...latest] : latest,
        );
        if (!hasMore || firstPage.current) setMore(hasMore);
        firstPage.current = false;
        setLoading(false);
        fail(false);
        if (scroll) requestAnimationFrame(scrollEnd);
        const top = latest.at(-1);
        if (top && unread.current > 0 && read.current !== top.id && !document.hidden) {
          read.current = top.id;
          void send({ op: 'read', roomId: roomKey, id: top.id })
            .then(reload)
            .catch(() => {
              read.current = -1;
            });
        }
      } catch {
        if (alive.current) {
          fail(true);
          setLoading(false);
        }
        break;
      }
    } while (again.current && alive.current);
    busy.current = false;
  }, [path, roomKey, reload, scrollEnd]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    unread.current = room.unread;
    void Promise.resolve().then(sync);
  }, [data.now, room.unread, sync]);
  async function loadOlder() {
    if (!items.length || older) return;
    setOlder(true);
    try {
      const prior = await request<HistoryPage>(`${path}&before=${items[0].id}`);
      const node = history.current;
      const height = node?.scrollHeight || 0;
      setItems((current) => [...prior.items, ...current]);
      setMore(prior.more);
      requestAnimationFrame(() => {
        if (node) node.scrollTop += node.scrollHeight - height;
      });
    } catch {
      toast('Não foi possível carregar mensagens anteriores.', true);
    } finally {
      setOlder(false);
    }
  }
  const writing = typing?.roomId === roomKey;
  const filtered = items.filter(
    (m) =>
      !query || normalize(`${excerpt(m)} ${m.body} ${person(m.userId).name}`).includes(normalize(query)),
  );
  const today = day(data.now),
    yesterday = day(data.now - 86400000);
  return (
    <div className="thread">
      <div className="thread-top">
        <button
          className="icon-button chat-back"
          onClick={() => go('conversas')}
          aria-label="Voltar às conversas"
        >
          <ArrowLeft size={21} />
        </button>
        <button className="title-contact" onClick={counterpart}>
          <RoomFace room={room} size={42} />
          <span>
            <strong className="ellipsis">{room.name}</strong>
            {writing ? (
              <small className="writing ellipsis">
                {room.direct ? 'Digitando...' : `${first(person(typing.userId).name)} está digitando...`}
              </small>
            ) : (
              <small>
                {other
                  ? other.online
                    ? 'Online'
                    : 'Offline'
                  : `${room.memberIds.length} ${room.memberIds.length === 1 ? 'membro' : 'membros'}`}
              </small>
            )}
          </span>
        </button>
        <button
          className="icon-button"
          aria-label="Buscar mensagens"
          onClick={() => {
            setQuery('');
            setSearch(!search);
          }}
        >
          {search ? <X size={20} /> : <Search size={20} />}
        </button>
        <button
          className="icon-button chat-alarm"
          aria-label="Acionar alarme"
          onClick={() => open({ kind: 'alarm' })}
        >
          <Siren size={21} />
        </button>
        <button className="icon-button info-button" aria-label="Detalhes da conversa" onClick={counterpart}>
          <Info size={20} />
        </button>
      </div>
      {search && (
        <div className="search-messages">
          <SearchBox value={query} set={setQuery} placeholder="Buscar nas mensagens carregadas" />
        </div>
      )}
      <div
        className="history"
        role="log"
        aria-label={`Mensagens de ${room.name}`}
        ref={history}
        onScroll={(e) => {
          const n = e.currentTarget;
          showJump(n.scrollHeight - n.clientHeight - n.scrollTop > 180);
        }}
      >
        {loading && (
          <div className="loading">
            <LoaderCircle className="spin" size={24} />
          </div>
        )}
        {more && (
          <button className="load-more" onClick={loadOlder} disabled={older}>
            {older ? 'Carregando...' : 'Mensagens anteriores'}
          </button>
        )}
        {!loading &&
          !filtered.length &&
          (error ? (
            <Empty icon={CircleAlert} title="Não foi possível carregar a conversa">
              <button className="see" onClick={() => void reload()}>
                Tentar novamente
              </button>
            </Empty>
          ) : (
            <Empty
              icon={room.direct ? MessagesSquare : UsersRound}
              title={query ? 'Nenhuma mensagem encontrada' : 'Comece a conversa'}
              text={query ? 'Tente outra busca.' : 'Envie uma mensagem, uma foto ou um áudio.'}
            />
          ))}
        {filtered.map((m, i) => {
          const date = day(m.created);
          return (
            <div key={m.id}>
              {(i === 0 || day(filtered[i - 1].created) !== date) && (
                <div className="day-separator">
                  <span>
                    {date === today ? 'Hoje' : date === yesterday ? 'Ontem' : datePt(m.created, true)}
                  </span>
                </div>
              )}
              <Bubble
                m={m}
                room={room}
                original={m.replyTo ? items.find((o) => o.id === m.replyTo) : undefined}
                respond={() => setReply(m)}
              />
            </div>
          );
        })}
      </div>
      {jump && (
        <button
          className="jump-end"
          onClick={scrollEnd}
          title="Última mensagem"
          aria-label="Ir à última mensagem"
        >
          <ArrowDown size={19} />
        </button>
      )}
      <Composer
        roomId={room.id}
        reply={reply}
        clear={() => setReply(null)}
        sent={() => {
          setQuery('');
          setSearch(false);
          needsScroll.current = true;
          requestAnimationFrame(scrollEnd);
        }}
      />
    </div>
  );
}
