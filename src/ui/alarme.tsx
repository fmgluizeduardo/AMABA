// Botão de alarme, tela vermelha com sirene, faixa de alarme ativo e histórico.
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  ChevronRight,
  Clock3,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Siren,
  UserRound,
  Volume2,
} from 'lucide-react';
import {
  alarmActive,
  alarmKinds,
  alarmMinutes,
  alarmPlace,
  moderator,
  since,
  stamp,
  type Alarm,
} from '@/lib/model';
import { errorText, locate, useApp } from './core';
import { Empty, Modal } from './shared';
import { playSiren, prepareSound } from './sirene';

type Kind = Alarm['kind'];
export function LocationButton({
  value,
  set,
}: {
  value: { lat: number; lng: number } | null;
  set: (value: { lat: number; lng: number } | null) => void;
}) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    if (value) return set(null);
    setBusy(true);
    try {
      set(await locate());
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      className={`button ghost${value ? ' chosen' : ''}`}
      aria-pressed={!!value}
      disabled={busy}
      onClick={toggle}
    >
      {busy ? <LoaderCircle size={18} className="spin" /> : <LocateFixed size={18} />}
      {value ? 'Localização anexada. Toque para tirar' : 'Anexar minha localização'}
    </button>
  );
}
export const mapLink = (point: { lat: number | null; lng: number | null }) =>
  point.lat !== null && point.lng !== null ? `https://maps.google.com/?q=${point.lat},${point.lng}` : null;

/** Janela para acionar o alarme. O caso mais comum (curva do aeroporto) exige só dois toques. */
export function TriggerAlarm() {
  const { open, change, go, toast, working, offline } = useApp();
  const [other, setOther] = useState(false);
  const [place, setPlace] = useState('');
  const [kind, setKind] = useState<Kind>('multa');
  const [note, setNote] = useState('');
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const where = other ? place.trim() : alarmPlace;
  async function fire() {
    if (where.length < 3) return toast('Informe o local do risco.', true);
    const result = await change({ op: 'alarm', place: where, kind, note: note.trim(), ...point });
    if (result?.id) {
      go('alarmes', result.id);
      toast('Alarme enviado a todos os motoristas');
    }
  }
  return (
    <Modal title="Acionar alarme" close={() => open(null)}>
      <div className="fields alarm-form">
        <div className="field-label">Onde está o risco?</div>
        <div className="choice-chips">
          <button type="button" aria-pressed={!other} onClick={() => setOther(false)}>
            {alarmPlace}
          </button>
          <button type="button" aria-pressed={other} onClick={() => setOther(true)}>
            Outro local
          </button>
        </div>
        {other && (
          <input
            autoFocus
            value={place}
            maxLength={120}
            onChange={(e) => setPlace(e.target.value)}
            aria-label="Local do risco"
            placeholder="Rua, avenida ou ponto de referência"
          />
        )}
        <div className="field-label">O que está acontecendo?</div>
        <div className="choice-chips">
          {(Object.entries(alarmKinds) as [Kind, string][]).map(([key, label]) => (
            <button type="button" key={key} aria-pressed={kind === key} onClick={() => setKind(key)}>
              {label}
            </button>
          ))}
        </div>
        <label>
          Detalhe <span>(opcional)</span>
          <input
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: sentido centro"
          />
        </label>
        <LocationButton value={point} set={setPoint} />
        <button type="button" className="fire-button" disabled={working || offline} onClick={fire}>
          {working ? <LoaderCircle className="spin" size={24} /> : <Siren size={26} />}
          DISPARAR ALARME
        </button>
        <p className="secondary">
          Toca nos aparelhos de todos. Seu nome, a data e o horário ficam registrados. Use com o carro
          parado.
        </p>
      </div>
    </Modal>
  );
}
/** Tela vermelha com sirene para quem ainda não respondeu a um alarme ativo. */
export function AlarmWatch() {
  const { data, change } = useApp();
  const [dismissed, dismiss] = useState<number[]>([]);
  const mine = data.me.id;
  const alarm = data.alarms.find(
    (a) =>
      alarmActive(a, data.now) &&
      a.userId !== mine &&
      !dismissed.includes(a.id) &&
      !a.acks.some((k) => k.userId === mine),
  );
  const id = alarm?.id;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // O primeiro toque na tela libera o som para os próximos alarmes.
    window.addEventListener('pointerdown', prepareSound);
    return () => window.removeEventListener('pointerdown', prepareSound);
  }, []);
  useEffect(() => {
    if (!id) return;
    box.current?.focus();
    return playSiren(30);
  }, [id]);
  if (!alarm) return null;
  const answer = (value: 'saindo' | 'ciente') => {
    dismiss((list) => [...list, alarm.id]);
    void change({ op: 'alarmAck', id: alarm.id, answer: value });
  };
  return (
    <div
      className="alarm-screen"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Alarme em ${alarm.place}`}
      tabIndex={-1}
      ref={box}
    >
      <div className="alarm-card">
        <Siren className="alarm-icon" size={74} strokeWidth={1.7} />
        <span className="alarm-kind">{alarmKinds[alarm.kind]}</span>
        <h2>{alarm.place}</h2>
        {alarm.note && <p className="alarm-note">{alarm.note}</p>}
        <p>
          Acionado por <strong>{alarm.userName}</strong>
          <br />
          {stamp(alarm.created)}
        </p>
        <button className="button wide" onClick={() => answer('saindo')}>
          Estou saindo do local
        </button>
        <button className="button ghost wide" onClick={() => answer('ciente')}>
          Não estou no local
        </button>
      </div>
    </div>
  );
}
export function AlarmBanner() {
  const { data, go, page, id } = useApp();
  const active = data.alarms.filter((a) => alarmActive(a, data.now));
  if (!active.length || (page === 'alarmes' && id === String(active[0].id))) return null;
  const [alarm] = active;
  return (
    <button className="alarm-banner" onClick={() => go('alarmes', String(alarm.id))}>
      <Siren size={18} />
      <span className="ellipsis">
        <strong>Alarme ativo:</strong> {alarm.place} · {alarmKinds[alarm.kind]} ·{' '}
        {since(alarm.created, data.now)}
        {active.length > 1 && ` · mais ${active.length - 1}`}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}
function Situation({ alarm, now }: { alarm: Alarm; now: number }) {
  const active = alarmActive(alarm, now);
  return (
    <span className={`state-tag ${active ? 'danger' : alarm.endReason === 'falso' ? 'warn' : 'done'}`}>
      {active
        ? 'Ativo'
        : alarm.endReason === 'falso'
          ? 'Alarme falso'
          : alarm.endReason === 'liberado'
            ? 'Local liberado'
            : 'Encerrado'}
    </span>
  );
}
function AlarmDetail({ alarm }: { alarm: Alarm }) {
  const { data, change, toast, working, go } = useApp();
  const active = alarmActive(alarm, data.now);
  const map = mapLink(alarm);
  const answered = alarm.userId === data.me.id || alarm.acks.some((k) => k.userId === data.me.id);
  const end = async (reason: 'liberado' | 'falso') => {
    if (await change({ op: 'alarmEnd', id: alarm.id, reason })) toast('Alarme encerrado');
  };
  return (
    <section className="single">
      <button className="back-link" onClick={() => go('alarmes')}>
        <ArrowLeft size={18} />
        Todos os alarmes
      </button>
      <div className="surface detail-page detail">
        <div className="spread">
          <span className="tiny-label">Alarme nº {alarm.id}</span>
          <Situation alarm={alarm} now={data.now} />
        </div>
        <h2>{alarm.place}</h2>
        <div className="facts">
          <span>
            <Siren />
            {alarmKinds[alarm.kind]}
          </span>
          <span>
            <UserRound />
            Acionado por {alarm.userName}
          </span>
          <span>
            <Clock3 />
            {stamp(alarm.created)}
          </span>
          {map && (
            <span>
              <MapPin />
              <a href={map} target="_blank" rel="noopener noreferrer">
                Ver localização no mapa
              </a>
            </span>
          )}
        </div>
        {alarm.note && <p className="detail-body">{alarm.note}</p>}
        <div className="timeline">
          <h3>
            {alarm.acks.length === 1
              ? '1 motorista respondeu'
              : `${alarm.acks.length} motoristas responderam`}
          </h3>
          {alarm.acks.map((ack) => (
            <div key={ack.id}>
              <CheckCheck size={16} />
              <span>
                <strong>{ack.userName}</strong>
                {ack.answer === 'saindo' ? ' estava no local e saiu' : ' não estava no local'}
              </span>
              <time>{stamp(ack.created)}</time>
            </div>
          ))}
          {alarm.endedAt && (
            <div>
              <Clock3 size={16} />
              <span>
                Encerrado por <strong>{alarm.endedByName}</strong>
              </span>
              <time>{stamp(alarm.endedAt)}</time>
            </div>
          )}
          {!alarm.endedAt && !active && (
            <p className="secondary">Encerrado automaticamente após {alarmMinutes} minutos.</p>
          )}
        </div>
        {active && (
          <>
            {!answered && (
              <button
                className="button"
                disabled={working}
                onClick={() => void change({ op: 'alarmAck', id: alarm.id, answer: 'saindo' })}
              >
                Estou saindo do local
              </button>
            )}
            <button className="button ghost" disabled={working} onClick={() => void end('liberado')}>
              Local liberado, encerrar alarme
            </button>
            {(alarm.userId === data.me.id || moderator(data.me)) && (
              <button className="subtle-link red" disabled={working} onClick={() => void end('falso')}>
                Foi alarme falso
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
export function Alarms() {
  const { data, id, go, open } = useApp();
  const [testing, setTesting] = useState(false);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const chosen = id && data.alarms.find((a) => String(a.id) === id);
  if (chosen) return <AlarmDetail alarm={chosen} />;
  function test() {
    stop.current?.();
    if (testing) return setTesting(false);
    stop.current = playSiren(4);
    setTesting(true);
    setTimeout(() => setTesting(false), 4000);
  }
  return (
    <section className="single alarms-page">
      <button className="fire-button" onClick={() => open({ kind: 'alarm' })}>
        <Siren size={28} />
        ACIONAR ALARME
      </button>
      <div className="surface sound-test">
        <span>
          <strong>Teste o som deste aparelho</strong>
          <small>Aumente o volume e, no iPhone, desligue o modo silencioso.</small>
        </span>
        <button className="button ghost small" onClick={test}>
          <Volume2 size={17} />
          {testing ? 'Parar' : 'Testar'}
        </button>
      </div>
      <div className="surface record-list">
        {data.alarms.map((a) => (
          <button key={a.id} onClick={() => go('alarmes', String(a.id))}>
            <span className="result-icon">
              <Siren size={19} />
            </span>
            <span className="record-copy">
              <strong>{a.place}</strong>
              <small>
                {alarmKinds[a.kind]} · {a.userName}
              </small>
              <small>{stamp(a.created)}</small>
            </span>
            <Situation alarm={a} now={data.now} />
          </button>
        ))}
        {!data.alarms.length && (
          <Empty
            icon={Siren}
            title="Nenhum alarme registrado"
            text="Quando alguém acionar, o registro completo aparece aqui."
          />
        )}
      </div>
    </section>
  );
}
