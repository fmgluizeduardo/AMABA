// Peças reaproveitadas: janelas, botões, fotos de perfil e formulários.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
  type FormEvent,
} from 'react';
import { useMediaUrl } from './session';
import {
  BadgeCheck,
  Camera,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Plus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { type Person, type Room } from '@/lib/model';
import { errorText, otherId, prepareImage, useApp, type Prompt } from './core';

export function Avatar({
  src,
  name,
  size = 44,
  online = false,
  official = false,
  file,
}: {
  file?: File | null;
  src?: string | null;
  name: string;
  size?: number;
  online?: boolean;
  official?: boolean;
}) {
  const thumbnail = src?.replace(/^\/img\/(cidade)\.webp$/, '/img/mini/$1.webp');
  const source = useMediaUrl(thumbnail);
  const initials = name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className={`avatar${official ? ' official' : ''}`}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
    >
      {file ? (
        <LocalPreview file={file} alt="" />
      ) : source ? (
        <img alt="" src={source} width={size} height={size} />
      ) : (
        <span>{initials || 'MB'}</span>
      )}
      {online && <i className="presence" aria-label="Online" />}
    </span>
  );
}
export function Face({ user, size, live = false }: { user: Person; size?: number; live?: boolean }) {
  return (
    <Avatar
      name={user.name}
      src={user.avatar}
      size={size}
      online={live && user.online}
      official={user.id === 'central'}
    />
  );
}
export function RoomFace({ room, size = 46 }: { room: Room; size?: number }) {
  const { person, data } = useApp();
  return room.direct ? (
    <Face size={size} user={person(otherId(room, data.me.id))} live />
  ) : (
    <Avatar name={room.name} src={room.photo} size={size} />
  );
}
export function Stack({
  people,
  size = 30,
  take = 4,
  extra = false,
}: {
  people: Person[];
  size?: number;
  take?: number;
  extra?: boolean;
}) {
  return (
    <span className="stack" aria-hidden="true">
      {people.slice(0, take).map((user) => (
        <Face key={user.id} user={user} size={size} />
      ))}
      {extra && people.length > take && (
        <span className="more-faces" style={{ height: size, width: size }}>
          +{people.length - take}
        </span>
      )}
    </span>
  );
}
export function Name({ user }: { user: Person }) {
  return (
    <span className="person-name">
      <span className="ellipsis">{user.name}</span>
      {user.role !== 'motorista' && (
        <BadgeCheck size={17} className="verified" aria-label="Perfil da equipe" />
      )}
    </span>
  );
}
export function SectionHeading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <h2>
        <Icon aria-hidden="true" />
        {title}
      </h2>
      {children}
    </div>
  );
}
export function SeeAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="see" onClick={onClick}>
      {label}
      <ChevronRight size={16} />
    </button>
  );
}
export function Add({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="button small" onClick={onClick}>
      <Plus size={18} strokeWidth={2.5} />
      {label}
    </button>
  );
}
export function Empty({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon size={32} strokeWidth={1.6} />
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
export function Submit({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const { working } = useApp();
  return (
    <button className="button wide" type="submit" disabled={working || disabled}>
      {working && <LoaderCircle size={18} className="spin" />}
      {children}
    </button>
  );
}
export function Tabs<T extends string>({
  items,
  value,
  select,
  label = 'Filtrar',
}: {
  items: readonly T[];
  value: T;
  select: (value: T) => void;
  label?: string;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item}
          aria-pressed={value === item}
          className={item === value ? 'active' : ''}
          onClick={() => select(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
export function Modal({
  children,
  title,
  close,
  wide = false,
  small = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  wide?: boolean;
  small?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const root = document.getElementById('shell');
    const focused = document.activeElement as HTMLElement | null;
    if (root) root.inert = true;
    const first = node.querySelector<HTMLElement>('[data-focus]');
    (first || node).focus({ preventScroll: true });
    return () => {
      if (root) root.inert = false;
      focused?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div
        className={`modal${wide ? ' roomy' : ''}${small ? ' narrow' : ''}`}
        ref={el}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Fechar" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div className="modal-content">{children}</div>
      </div>
    </div>
  );
}
export function Confirm({ prompt }: { prompt: Prompt }) {
  const { open, working } = useApp();
  return (
    <Modal title={prompt.title} small close={() => open(null)}>
      <p className="secondary">{prompt.text}</p>
      <div className="button-row end separated">
        <button className="button ghost" onClick={() => open(null)}>
          Cancelar
        </button>
        <button className="button danger" disabled={working} onClick={() => void prompt.confirm()}>
          {prompt.label}
        </button>
      </div>
    </Modal>
  );
}
export function LocalPreview({ file, alt }: { file: File; alt: string }) {
  const attach = useCallback(
    (node: HTMLImageElement | HTMLAudioElement | null) => {
      if (!node) return;
      const url = URL.createObjectURL(file);
      node.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );
  return file.type.startsWith('image/') ? <img ref={attach} alt={alt} /> : <audio ref={attach} controls />;
}
export function ImagePicker({
  label = 'Adicionar foto',
  file,
  set,
  preview,
  profile,
}: {
  label?: string;
  file: File | null;
  set: (file: File | null) => void;
  preview?: string | null;
  profile?: Person;
}) {
  const { toast } = useApp();
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function select(selected: File) {
    setLoading(true);
    try {
      set(await prepareImage(selected, profile ? 480 : 1600));
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className={`file-picker${profile ? ' avatar-picker' : ''}`}>
      <input
        hidden
        type="file"
        ref={input}
        accept="image/*"
        aria-label={label}
        onChange={(e) => {
          const item = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (item) void select(item);
        }}
      />
      {profile ? (
        <button
          className="change-avatar"
          type="button"
          onClick={() => input.current?.click()}
          aria-label="Trocar foto do perfil"
        >
          <Avatar src={preview} file={file} name={profile.name} size={92} />
          <span>{loading ? <LoaderCircle className="spin" size={17} /> : <Camera size={17} />}</span>
        </button>
      ) : (
        <button
          type="button"
          className="upload-area"
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          {file ? (
            <LocalPreview file={file} alt="Prévia" />
          ) : (
            preview && <MediaImg src={preview} alt="Prévia" />
          )}
          <span>
            {loading ? <LoaderCircle className="spin" size={20} /> : <ImagePlus size={20} />}
            {file || preview ? 'Trocar foto' : label}
          </span>
        </button>
      )}
      {file && (
        <button
          type="button"
          aria-label="Remover foto selecionada"
          className="icon-button clear-file"
          onClick={() => set(null)}
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+)/g).map((piece, i) =>
        i % 2 === 1 ? (
          <a key={i} href={piece} target="_blank" rel="noreferrer noopener">
            {piece}
          </a>
        ) : (
          piece
        ),
      )}
    </>
  );
}
export function formFields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  return (name: string) => String(form.get(name) || '').trim();
}
export function MediaImg({ src, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const source = useMediaUrl(src);
  return <img alt="" {...props} src={source} />;
}
