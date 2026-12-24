// Tela inicial.
import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  MessageCircleMore,
  MessagesSquare,
  PencilLine,
  UserPlus,
} from 'lucide-react';
import { first, photo } from '@/lib/model';
import { useApp } from './core';
import { Empty, RoomFace, SectionHeading, SeeAll, Stack } from './shared';
import { Bulletin } from './board';
import { PushReminder } from './push-toggle';
import { ChatRow, Upcoming, DiscoverGroups } from './widgets';

const banners = [
  { image: 'capa', first: 'Juntos somos', accent: 'mais fortes!', link: 'motoristas', label: '' },
  {
    image: 'estrada',
    first: 'Unidos pela',
    accent: 'mobilidade!',
    link: 'grupos',
    label: 'Explorar grupos',
  },
  {
    image: 'alimentos',
    first: 'Unidos pela',
    accent: 'comunidade.',
    link: 'acoes',
    label: 'Conhecer as ações',
  },
] as const;
function Hero() {
  const { data, go } = useApp();
  const [slide, setSlide] = useState(0);
  const touch = useRef(0);
  const banner = banners[slide];
  const online = data.people.filter((p) => p.online);
  const faces = online
    .filter((p) => p.id !== data.me.id)
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  if (faces.length < 4) faces.push(data.me);
  return (
    <section
      className={`hero hero-${slide}`}
      aria-label="Destaques"
      aria-roledescription="carrossel"
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const delta = touch.current - e.changedTouches[0].clientX;
        if (Math.abs(delta) > 55) setSlide((slide + (delta > 0 ? 1 : 2)) % 3);
      }}
    >
      <picture key={banner.image}>
        {slide === 0 && <source media="(max-width: 600px)" srcSet={photo('capa-compacta')} />}
        <img className="hero-background" fetchPriority="high" src={photo(banner.image)} alt="" />
      </picture>
      <svg className="speed-line" viewBox="0 0 570 86" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="streak" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#ffc400" />
            <stop offset="1" stopColor="#ffb000" />
          </linearGradient>
        </defs>
        <path fill="url(#streak)" d="M0 86C240 88 431 55 570 11V86Z" />
        <path d="M210 85Q433 54 570 0Q455 54 210 85Z" fill="#ffd01a" />
      </svg>
      <div className="hero-copy">
        <h2>
          {banner.first}
          <br />
          <span>{banner.accent}</span>
        </h2>
        {slide === 0 ? (
          <button className="online-link" onClick={() => go('motoristas', 'online')}>
            <Stack people={faces} size={34} />
            <span>
              <i className="live-dot" />
              <strong>{online.length}</strong>
              <span className="drivers-label">
                {online.length === 1 ? 'motorista' : 'motoristas'}&nbsp;
              </span>
              online
            </span>
          </button>
        ) : (
          <button className="hero-link" onClick={() => go(banner.link)}>
            {banner.label}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      <div className="slide-dots">
        {banners.map((b, i) => (
          <button
            key={b.image}
            aria-label={`Destaque ${i + 1}: ${b.first} ${b.accent}`}
            aria-pressed={i === slide}
            onClick={() => setSlide(i)}
          >
            <span />
          </button>
        ))}
      </div>
    </section>
  );
}

function Recent() {
  const { chats, go, open } = useApp();
  return (
    <section className="recent">
      <SectionHeading icon={MessagesSquare} title="Conversas recentes">
        <SeeAll label="Ver todas" onClick={() => go('conversas')} />
      </SectionHeading>
      {chats.length ? (
        <>
          <div className="surface recent-list">
            {chats.slice(0, 4).map((r) => (
              <ChatRow room={r} key={r.id} />
            ))}
          </div>
          <div className="quick-chats">
            {chats.slice(0, 8).map((r) => (
              <button key={r.id} aria-label={r.name} onClick={() => go('conversas', r.id)}>
                <span className="bubble-face">
                  <RoomFace room={r} size={54} />
                  {r.unread > 0 && <b className="count">{r.unread > 99 ? '99+' : r.unread}</b>}
                </span>
                <span className="ellipsis">{first(r.name)}</span>
              </button>
            ))}
            {chats.length < 4 && (
              <button onClick={() => open({ kind: 'newChat' })}>
                <span className="bubble-face new-bubble">
                  <MessageCircleMore size={24} />
                </span>
                Nova
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="surface">
          <Empty icon={MessagesSquare} title="Comece uma conversa">
            <button className="see" onClick={() => open({ kind: 'newChat' })}>
              Nova conversa <ChevronRight size={16} />
            </button>
          </Empty>
        </div>
      )}
    </section>
  );
}
export function Home() {
  const { data, go } = useApp();
  return (
    <div className="home">
      <Hero />
      <PushReminder />
      {data.me.role === 'admin' && data.pending > 0 && (
        <div className="notice-card">
          <UserPlus size={21} />
          <span>
            <strong>
              {data.pending === 1
                ? '1 cadastro aguarda aprovação'
                : `${data.pending} cadastros aguardam aprovação`}
            </strong>
          </span>
          <button className="button small" onClick={() => go('admin')}>
            Analisar
          </button>
        </div>
      )}
      {!data.me.complete && data.me.role === 'admin' && (
        <div className="notice-card">
          <PencilLine size={21} />
          <span>
            <strong>Complete a sua própria ficha</strong>
            <small>Ela é exigida de todos os motoristas, inclusive administradores.</small>
          </span>
          <button className="button small" onClick={() => go('admin', data.me.id)}>
            Completar
          </button>
        </div>
      )}
      <div className="dashboard-grid">
        <Bulletin />
        <Recent />
        <Upcoming />
        <DiscoverGroups />
      </div>
    </div>
  );
}
