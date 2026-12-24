// Blocos da tela inicial: conversas, próximos eventos e grupos.
import { CalendarDays, CheckCheck, ChevronRight, Image as ImageIcon, Mic, UsersRound } from 'lucide-react';
import { duration, first, messageTime, type Room } from '@/lib/model';
import { useApp } from './core';
import { Empty, RoomFace, SectionHeading, SeeAll } from './shared';
import { ActivityRow } from './agenda';

export function ChatRow({ room, selected = false }: { room: Room; selected?: boolean }) {
  const { data, person, go, typing } = useApp();
  const last = room.last;
  const mine = last?.userId === data.me.id;
  const writing = typing?.roomId === room.id;
  return (
    <button
      className={`chat-row${selected ? ' selected' : ''}${room.unread ? ' not-read' : ''}`}
      onClick={() => go('conversas', room.id)}
    >
      <RoomFace room={room} />
      <span className="chat-summary">
        <span className="chat-line">
          <strong className="ellipsis">{room.name}</strong>
          <time>{last && messageTime(last.created, data.now)}</time>
        </span>
        <span className="chat-line lower">
          {writing ? (
            <span className="writing ellipsis">
              {room.direct ? 'Digitando...' : `${first(person(typing.userId).name)} está digitando...`}
            </span>
          ) : (
            <span className="ellipsis">
              {last ? (
                <>
                  {mine ? (
                    <CheckCheck size={15} className="sent-tick" />
                  ) : (
                    !room.direct && `${first(person(last.userId).name)}: `
                  )}
                  {last.kind === 'image' ? (
                    <>
                      <ImageIcon size={15} /> Foto
                    </>
                  ) : last.kind === 'audio' ? (
                    <>
                      <Mic size={15} /> Áudio{last.duration > 0 ? ` · ${duration(last.duration)}` : ''}
                    </>
                  ) : (
                    last.body
                  )}
                </>
              ) : (
                'Comece uma conversa'
              )}
            </span>
          )}
          {room.unread > 0 && <b className="count">{room.unread > 99 ? '99+' : room.unread}</b>}
        </span>
      </span>
    </button>
  );
}
export function Upcoming() {
  const { data, go, open } = useApp();
  const list = data.activities.filter((a) => a.start > data.now).slice(0, 3);
  return (
    <section className="upcoming">
      <SectionHeading icon={CalendarDays} title="Próximos eventos">
        <SeeAll label="Ver agenda" onClick={() => go('agenda')} />
      </SectionHeading>
      <div className="surface event-list">
        {list.length ? (
          list.map((a) => <ActivityRow key={a.id} activity={a} compact />)
        ) : (
          <Empty icon={CalendarDays} title="Nenhum evento agendado">
            <button className="see" onClick={() => open({ kind: 'newActivity', type: 'reuniao' })}>
              Agendar reunião
              <ChevronRight size={16} />
            </button>
          </Empty>
        )}
      </div>
    </section>
  );
}
export function DiscoverGroups() {
  const { groups, go, open } = useApp();
  const all = groups.filter((g) => !g.joined).slice(0, 3);
  if (!all.length) return null;
  return (
    <section className="discover">
      <SectionHeading icon={UsersRound} title="Descubra grupos">
        <SeeAll label="Ver todos" onClick={() => go('grupos')} />
      </SectionHeading>
      <div className="surface group-rows">
        {all.map((g) => (
          <button key={g.id} className="result" onClick={() => open({ kind: 'group', id: g.id })}>
            <RoomFace room={g} size={43} />
            <span>
              <strong>{g.name}</strong>
              <small>{g.memberIds.length} membros</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
    </section>
  );
}
