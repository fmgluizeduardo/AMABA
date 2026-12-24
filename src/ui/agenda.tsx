// Agenda, reuniões, eventos e ações comunitárias.
import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  ExternalLink,
  HandHeart,
  MapPin,
  MessagesSquare,
  Share2,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { activityNames, clock, datePt, day, moderator, pad, type Activity } from '@/lib/model';
import { share, useApp } from './core';
import {
  Add,
  Empty,
  Face,
  formFields,
  ImagePicker,
  Modal,
  RichText,
  Stack,
  Submit,
  Tabs,
  MediaImg,
} from './shared';

const months = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const dateParts = (date: number) => day(date).split('-').map(Number);
function DateTile({ date }: { date: number }) {
  const [, m, d] = dateParts(date);
  return (
    <span className="date-tile">
      <strong>{pad(d)}</strong>
      <span>{months[m - 1].slice(0, 3)}</span>
    </span>
  );
}
export function ActivityRow({ activity: a, compact = false }: { activity: Activity; compact?: boolean }) {
  const { open, data, person } = useApp();
  return (
    <button
      className={`event-row${compact ? ' compact' : ''}`}
      onClick={() => open({ kind: 'activity', id: a.id })}
    >
      <DateTile date={a.start} />
      <span className="event-copy">
        {!compact && (
          <span className="tiny-label">
            {activityNames[a.kind]}{' '}
            {a.going.includes(data.me.id) && (
              <span className="going">
                <Check size={13} /> Confirmado
              </span>
            )}
          </span>
        )}
        <strong className="ellipsis">{a.title}</strong>
        <small>
          <Clock3 size={14} />
          {clock(a.start)}
          <span className="separator">•</span>
          <MapPin size={14} />
          <span className="ellipsis">{a.place}</span>
        </small>
        {!compact && a.going.length > 0 && (
          <small className="participants">
            <Stack people={a.going.map(person)} size={24} take={3} />
            {a.going.length} {a.going.length === 1 ? 'participante' : 'participantes'}
          </small>
        )}
      </span>
      <ChevronRight className="event-arrow" size={18} />
    </button>
  );
}
function Month({ selected, select }: { selected: string; select: (date: string) => void }) {
  const { data } = useApp();
  const now = day(data.now);
  const [year, month] = dateParts(data.now);
  const [shift, setShift] = useState(0);
  const anchor = new Date(Date.UTC(year, month - 1 + shift, 1));
  const y = anchor.getUTCFullYear(),
    m = anchor.getUTCMonth();
  const length = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return (
    <div className="surface month-card">
      <div className="month-nav">
        <button className="icon-button" aria-label="Mês anterior" onClick={() => setShift(shift - 1)}>
          <ChevronLeft size={20} />
        </button>
        <strong>
          {months[m]} {y}
        </strong>
        <button className="icon-button" aria-label="Próximo mês" onClick={() => setShift(shift + 1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="calendar">
        {weekdays.map((w) => (
          <small key={w}>{w}</small>
        ))}
        {Array.from({ length: anchor.getUTCDay() }, (_, i) => (
          <span key={`skip${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const value = `${y}-${pad(m + 1)}-${pad(i + 1)}`;
          const count = data.activities.filter((a) => day(a.start) === value).length;
          return (
            <button
              key={value}
              className={`${value === now ? 'today' : ''}${selected === value ? ' selected' : ''}`}
              title={`${count} compromissos`}
              onClick={() => select(selected === value ? '' : value)}
            >
              {i + 1}
              {count > 0 && <i />}
            </button>
          );
        })}
      </div>
      <button
        className="see"
        onClick={() => {
          select('');
          setShift(0);
        }}
      >
        Ver toda a agenda
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
function ActionCard({ a }: { a: Activity }) {
  const { open, person, data } = useApp();
  return (
    <button className="surface action-card" onClick={() => open({ kind: 'activity', id: a.id })}>
      <span className="activity-cover">
        {a.photo ? <MediaImg src={a.photo} /> : <HandHeart size={56} />}
        <DateTile date={a.start} />
      </span>
      <span className="action-text">
        <strong>{a.title}</strong>
        <span className="secondary">{a.description}</span>
        <small>
          <MapPin size={15} />
          {a.place} • {clock(a.start)}
        </small>
        <span className="spread">
          <Stack people={a.going.map(person)} take={3} extra size={30} />
          <span className="see">
            {a.going.includes(data.me.id) ? 'Confirmado' : 'Ver ação'}
            <ChevronRight size={16} />
          </span>
        </span>
      </span>
    </button>
  );
}
export function Activities() {
  const { data, page, open, id, go } = useApp();
  const actions = page === 'acoes';
  const [filter, setFilter] = useState('Próximos');
  const [date, setDate] = useState('');
  const [showMonth, setShowMonth] = useState(false);
  const [category, setCategory] = useState('');
  const list = data.activities.filter(
    (a) =>
      (!actions || a.kind === 'acao') &&
      (!category || a.kind === category) &&
      (date
        ? day(a.start) === date
        : filter === 'Anteriores'
          ? a.start <= data.now
          : a.start > data.now && (filter !== 'Confirmados' || a.going.includes(data.me.id))),
  );
  if (filter === 'Anteriores') list.reverse();
  const add = () => open({ kind: 'newActivity', type: actions ? 'acao' : 'reuniao' });
  if (id)
    return (
      <section className="single">
        <button className="back-link" onClick={() => go(page)}>
          <ArrowLeft size={18} />
          Voltar
        </button>
        <div className="surface detail-page">
          <ActivityInfo id={id} />
        </div>
      </section>
    );
  return (
    <section className="agenda-page">
      <div className="toolbar">
        <Tabs
          items={['Próximos', 'Confirmados', 'Anteriores']}
          value={filter}
          select={(item) => {
            setFilter(item);
            setDate('');
          }}
        />
        <Add label={actions ? 'Nova ação' : 'Agendar'} onClick={add} />
      </div>
      <div className={actions ? 'action-grid' : 'calendar-layout'}>
        {!actions && (
          <div className={`month-wrap${showMonth ? ' visible' : ''}`}>
            <Month
              selected={date}
              select={(value) => {
                setDate(value);
                setCategory('');
                setFilter('Próximos');
                setShowMonth(false);
              }}
            />
          </div>
        )}
        {!actions && (
          <div className="agenda-filter">
            <select
              aria-label="Tipo de compromisso"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Todos os tipos</option>
              <option value="reuniao">Reuniões</option>
              <option value="evento">Eventos</option>
              <option value="acao">Ações</option>
            </select>
            <button className="button ghost small" onClick={() => setShowMonth(!showMonth)}>
              <CalendarDays size={17} /> Calendário
            </button>
            {date && (
              <button className="see" onClick={() => setDate('')}>
                {date.split('-').reverse().join('/')} ×
              </button>
            )}
          </div>
        )}
        {list.length ? (
          actions ? (
            list.map((a) => <ActionCard key={a.id} a={a} />)
          ) : (
            <div className="surface event-list">
              {list.map((a) => (
                <ActivityRow key={a.id} activity={a} />
              ))}
            </div>
          )
        ) : (
          <div className="surface placeholder">
            <Empty
              icon={actions ? HandHeart : CalendarDays}
              title={actions ? 'Nenhuma ação nesta lista' : 'Nenhum compromisso aqui'}
              text="Experimente outros filtros ou crie um novo compromisso."
            >
              <button className="see" onClick={add}>
                <CalendarPlus size={18} />
                {actions ? 'Criar ação' : 'Agendar reunião'}
              </button>
            </Empty>
          </div>
        )}
      </div>
    </section>
  );
}
export function CreateActivity({ type, group }: { type: Activity['kind']; group?: string }) {
  const { data, groups, open, change, toast } = useApp();
  const [file, set] = useState<File | null>(null);
  const [kind, setKind] = useState(type);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const start = Date.parse(`${get('date')}T${get('time')}:00-03:00`);
    if (!start || start <= data.now) {
      toast('Escolha uma data e horário futuros.', true);
      return;
    }
    const response = await change(
      {
        op: 'activity',
        kind,
        title: get('title'),
        description: get('description'),
        place: get('place'),
        link: get('link'),
        roomId: get('group') || undefined,
        start,
      },
      file,
    );
    if (response?.id) {
      open({ kind: 'activity', id: response.id });
      toast(kind === 'acao' ? 'Ação criada' : 'Compromisso agendado');
    }
  }
  return (
    <Modal title={type === 'acao' ? 'Nova ação' : 'Agendar compromisso'} close={() => open(null)}>
      <form className="fields" onSubmit={submit}>
        <div className="type-options">
          {(['reuniao', 'evento', 'acao'] as const).map((k) => (
            <button
              type="button"
              className={kind === k ? 'selected' : ''}
              key={k}
              onClick={() => setKind(k)}
            >
              {activityNames[k]}
            </button>
          ))}
        </div>
        <label>
          Título
          <input
            required
            data-focus
            name="title"
            minLength={3}
            maxLength={96}
            placeholder={kind === 'acao' ? 'Nome da ação' : 'Nome do encontro'}
          />
        </label>
        <div className="split-fields">
          <label>
            Data
            <input
              type="date"
              required
              name="date"
              min={day(data.now)}
              defaultValue={day(data.now + 86400000)}
            />
          </label>
          <label>
            Hora de Barretos
            <input required type="time" name="time" defaultValue="19:00" />
          </label>
        </div>
        <label>
          Local
          <input
            required
            name="place"
            minLength={2}
            maxLength={140}
            placeholder="Endereço ou reunião online"
          />
        </label>
        <label>
          Descrição
          <textarea
            required
            name="description"
            rows={3}
            maxLength={3500}
            placeholder="Inclua a pauta e as instruções para participar."
          />
        </label>
        <label>
          Grupo de conversa
          <select name="group" defaultValue={group || ''}>
            <option value="">Sem grupo vinculado</option>
            {groups
              .filter((g) => g.joined)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Link para participar <span>(opcional)</span>
          <input name="link" type="url" maxLength={1000} placeholder="https://..." />
        </label>
        <ImagePicker label="Adicionar capa" file={file} set={set} />
        <Submit>{kind === 'acao' ? 'Criar ação' : 'Agendar'}</Submit>
      </form>
    </Modal>
  );
}
function calendarFile(a: Activity) {
  const time = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace('.000', '');
  const clean = (str: string) => str.replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Motora Barretos//Agenda//PT',
    'BEGIN:VEVENT',
    `UID:${a.id}@motora-barretos`,
    `DTSTAMP:${time(a.created)}`,
    `DTSTART:${time(a.start)}`,
    `DTEND:${time(a.start + 3600000)}`,
    `SUMMARY:${clean(a.title)}`,
    `LOCATION:${clean(a.place)}`,
    `DESCRIPTION:${clean(a.description + ' ' + a.link)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
}
function ActivityInfo({ id }: { id: string }) {
  const { data, person, change, open, go, groups, toast, page, working } = useApp();
  const [seePeople, setPeople] = useState(false);
  const a = data.activities.find((a) => a.id === id);
  if (!a) return <Empty icon={CalendarDays} title="Compromisso indisponível" />;
  const room = groups.find((g) => g.id === a.roomId);
  const attending = a.going.includes(data.me.id);
  const ended = a.start <= data.now;
  const toggle = async () => {
    if (await change({ op: 'participate', id, on: !attending }))
      toast(attending ? 'Presença cancelada' : 'Presença confirmada!');
  };
  const remove = () =>
    open({
      kind: 'confirm',
      title: 'Excluir compromisso?',
      text: 'O item será removido da agenda de todos os motoristas.',
      label: 'Excluir',
      confirm: async () => {
        if (await change({ op: 'removeActivity', id })) {
          go(page);
          toast('Compromisso excluído');
        }
      },
    });
  return (
    <div className="detail">
      {a.photo && <MediaImg className="detail-cover" src={a.photo} />}
      <h2>{a.title}</h2>
      <div className="facts">
        <span>
          <CalendarDays />
          {datePt(a.start, true)} às {clock(a.start)}
        </span>
        <span>
          <MapPin />
          {a.place}
        </span>
        <span>
          <UsersRound />
          Organização: {person(a.userId).name}
        </span>
      </div>
      <p className="detail-body">
        <RichText text={a.description} />
      </p>
      <button className="people-toggle" onClick={() => setPeople(!seePeople)}>
        <Stack people={a.going.map(person)} size={30} />
        {a.going.length} {a.going.length === 1 ? 'presença confirmada' : 'presenças confirmadas'}{' '}
        <ChevronRight size={16} />
      </button>
      {seePeople && (
        <div className="mini-people">
          {a.going.map((uid) => (
            <button key={uid} className="result" onClick={() => open({ kind: 'person', id: uid })}>
              <Face user={person(uid)} size={32} />
              {person(uid).name}
            </button>
          ))}
        </div>
      )}
      {a.link && (
        <a href={a.link} className="button ghost" rel="noopener noreferrer" target="_blank">
          <ExternalLink size={18} />
          Abrir link da {a.kind === 'evento' ? 'atividade' : activityNames[a.kind].toLowerCase()}
        </a>
      )}
      {room && (
        <button
          className="button ghost"
          onClick={() => (room.joined ? go('conversas', room.id) : open({ kind: 'group', id: room.id }))}
        >
          <MessagesSquare size={18} />
          {room.name}
        </button>
      )}
      {ended ? (
        <p className="secondary">As confirmações foram encerradas.</p>
      ) : (
        <button disabled={working} className={`button${attending ? ' ghost' : ''}`} onClick={toggle}>
          {attending ? (
            <>
              <Check size={18} />
              Cancelar presença
            </>
          ) : a.kind === 'acao' ? (
            'Participar da ação'
          ) : (
            'Confirmar presença'
          )}
        </button>
      )}
      <div className="button-row wrapping">
        <a className="subtle-link" href={calendarFile(a)} download="motora-barretos.ics">
          <Download size={16} /> Calendário
        </a>
        <button
          className="subtle-link"
          onClick={() => void share(a.title, `${a.kind === 'acao' ? 'acoes' : 'agenda'}/${id}`, toast)}
        >
          <Share2 size={16} /> Compartilhar
        </button>
        {(a.userId === data.me.id || moderator(data.me)) && (
          <button className="subtle-link red" onClick={remove}>
            <Trash2 size={16} /> Excluir
          </button>
        )}
      </div>
    </div>
  );
}
export function ActivityDetail({ id }: { id: string }) {
  const { data, open } = useApp();
  const a = data.activities.find((item) => item.id === id);
  return (
    <Modal title={a ? activityNames[a.kind] : 'Agenda'} close={() => open(null)}>
      <ActivityInfo id={id} />
    </Modal>
  );
}
