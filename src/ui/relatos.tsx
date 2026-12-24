// Denúncias, sugestões, reclamações e pedidos de correção.
import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardPenLine,
  Clock3,
  FileText,
  MapPin,
  Plus,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { day, protocol, reportKinds, reportStatus, stamp, type Report } from '@/lib/model';
import { useApp } from './core';
import { Empty, formFields, ImagePicker, MediaImg, Modal, RichText, Submit, Tabs } from './shared';
import { LocationButton, mapLink } from './alarme';

const tone: Record<Report['status'], string> = {
  recebida: 'warn',
  analise: 'info',
  concluida: 'done',
  arquivada: '',
};
const StatusTag = ({ status }: { status: Report['status'] }) => (
  <span className={`state-tag ${tone[status]}`}>{reportStatus[status]}</span>
);
export function NewReport({ type }: { type?: Report['kind'] }) {
  const { data, open, change, go, toast } = useApp();
  const [kind, setKind] = useState<Report['kind']>(type || 'denuncia');
  const [file, setFile] = useState<File | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const fact = kind === 'denuncia' || kind === 'reclamacao';
  async function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const happened = get('date')
      ? Date.parse(`${get('date')}T${get('time') || '12:00'}:00-03:00`)
      : undefined;
    if (happened && happened > Date.now()) return toast('A data do ocorrido não pode ser futura.', true);
    const result = await change(
      {
        op: 'report',
        kind,
        title: get('title'),
        body: get('body'),
        place: get('place'),
        involved: get('involved'),
        happened,
        ...point,
      },
      file,
    );
    if (result?.id) {
      go('relatos', result.id);
      toast(`Registrado com o protocolo ${protocol(Number(result.id))}`);
    }
  }
  return (
    <Modal title="Novo relato" close={() => open(null)}>
      <form className="fields" onSubmit={submit}>
        <div className="choice-chips" role="group" aria-label="Tipo de relato">
          {(Object.entries(reportKinds) as [Report['kind'], string][]).map(([key, label]) => (
            <button type="button" key={key} aria-pressed={kind === key} onClick={() => setKind(key)}>
              {label}
            </button>
          ))}
        </div>
        <label>
          Assunto
          <input name="title" required minLength={3} maxLength={96} data-focus />
        </label>
        <label>
          {kind === 'cadastro' ? 'O que precisa ser corrigido?' : 'Descrição completa'}
          <textarea
            name="body"
            required
            minLength={10}
            maxLength={5000}
            rows={5}
            placeholder={
              fact ? 'O que aconteceu, como e quem estava envolvido.' : 'Explique com o máximo de detalhes.'
            }
          />
        </label>
        {kind !== 'cadastro' && (
          <label>
            Local {!fact && <span>(opcional)</span>}
            <input
              name="place"
              required={fact}
              maxLength={160}
              placeholder="Endereço ou ponto de referência"
            />
          </label>
        )}
        {fact && (
          <>
            <div className="split-fields">
              <label>
                Data do ocorrido
                <input type="date" name="date" required max={day(data.now)} defaultValue={day(data.now)} />
              </label>
              <label>
                Horário aproximado
                <input type="time" name="time" required />
              </label>
            </div>
            <label>
              Envolvidos <span>(nomes, placas ou plataforma, se souber)</span>
              <input name="involved" maxLength={300} />
            </label>
            <LocationButton value={point} set={setPoint} />
          </>
        )}
        <ImagePicker label="Adicionar foto ou print" file={file} set={setFile} />
        <p className="secondary">
          Só você e os administradores veem este relato. Seu nome, a data, o horário e o aparelho ficam
          registrados.
        </p>
        <Submit>Registrar</Submit>
      </form>
    </Modal>
  );
}
function ReportDetail({ report }: { report: Report }) {
  const { data, go, change, open, toast } = useApp();
  const admin = data.me.role === 'admin';
  const [form, setForm] = useState(0);
  const map = mapLink(report);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    const status = (get('status') || undefined) as Report['status'] | undefined;
    if (await change({ op: 'reportNote', id: report.id, body: get('body'), status })) {
      setForm(form + 1);
      toast('Resposta registrada');
    }
  }
  return (
    <section className="single">
      <button className="back-link" onClick={() => go('relatos')}>
        <ArrowLeft size={18} />
        Todos os relatos
      </button>
      <div className="surface detail-page detail">
        <div className="spread">
          <span className="tiny-label">
            {protocol(report.id)} · {reportKinds[report.kind]}
          </span>
          <StatusTag status={report.status} />
        </div>
        <h2>{report.title}</h2>
        <div className="facts">
          <span>
            <UserRound />
            Registrado por {report.userName}
          </span>
          <span>
            <Clock3 />
            {stamp(report.created)}
          </span>
          {report.happened && (
            <span>
              <CalendarDays />
              Ocorreu em {stamp(report.happened).slice(0, -3)}
            </span>
          )}
          {report.place && (
            <span>
              <MapPin />
              {report.place}
            </span>
          )}
          {map && (
            <span>
              <MapPin />
              <a href={map} target="_blank" rel="noopener noreferrer">
                Ver localização no mapa
              </a>
            </span>
          )}
          {report.involved && (
            <span>
              <UsersRound />
              Envolvidos: {report.involved}
            </span>
          )}
        </div>
        <p className="detail-body">
          <RichText text={report.body} />
        </p>
        {report.photo && (
          <button
            className="post-image"
            aria-label="Ampliar imagem"
            onClick={() => open({ kind: 'image', url: report.photo! })}
          >
            <MediaImg src={report.photo} alt="Foto do relato" />
          </button>
        )}
        <div className="timeline">
          <h3>Andamento</h3>
          {!report.notes.length && <p className="secondary">Aguardando a administração.</p>}
          {report.notes.map((note) => (
            <div key={note.id} className="note">
              <FileText size={16} />
              <span>
                <strong>{note.userName}</strong>
                {note.status && ` mudou para “${reportStatus[note.status]}”`}
                {note.body && <p>{note.body}</p>}
              </span>
              <time>{stamp(note.created)}</time>
            </div>
          ))}
        </div>
        <form key={form} className="fields" onSubmit={submit}>
          {admin && (
            <label>
              Situação
              <select name="status" defaultValue={report.status}>
                {Object.entries(reportStatus).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {admin ? 'Resposta ao motorista' : 'Acrescentar informação'}
            <textarea name="body" rows={3} maxLength={3000} required={!admin} />
          </label>
          <Submit>Registrar</Submit>
        </form>
      </div>
    </section>
  );
}
export function Reports() {
  const { data, id, go, open } = useApp();
  const admin = data.me.role === 'admin';
  const [tab, setTab] = useState('Todos');
  const chosen = id && data.reports.find((r) => String(r.id) === id);
  if (chosen) return <ReportDetail key={chosen.id} report={chosen} />;
  const waiting = (r: Report) => r.status === 'recebida' || r.status === 'analise';
  const list = data.reports.filter((r) => tab === 'Todos' || (tab === 'Em aberto') === waiting(r));
  return (
    <section className="single wide-single">
      <div className="toolbar">
        <Tabs items={['Todos', 'Em aberto', 'Encerrados']} value={tab} select={setTab} />
        <button className="button small" onClick={() => open({ kind: 'report' })}>
          <Plus size={18} strokeWidth={2.5} />
          Novo relato
        </button>
      </div>
      <p className="secondary">
        {admin
          ? 'Você vê os relatos de todos os motoristas.'
          : 'Aqui aparecem os seus relatos. Eles são lidos somente pelos administradores.'}
      </p>
      <div className="surface record-list">
        {list.map((r) => (
          <button key={r.id} onClick={() => go('relatos', String(r.id))}>
            <span className="result-icon">
              <ClipboardPenLine size={19} />
            </span>
            <span className="record-copy">
              <strong>{r.title}</strong>
              <small>
                {protocol(r.id)} · {reportKinds[r.kind]}
                {admin && ` · ${r.userName}`}
              </small>
              <small>{stamp(r.created)}</small>
            </span>
            <StatusTag status={r.status} />
          </button>
        ))}
        {!list.length && (
          <Empty
            icon={ClipboardPenLine}
            title="Nenhum relato aqui"
            text="Registre uma denúncia, sugestão ou reclamação."
          />
        )}
      </div>
    </section>
  );
}
