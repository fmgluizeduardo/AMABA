// Mural de avisos, comentários e curtidas.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Ellipsis,
  Heart,
  Megaphone,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  SendHorizontal,
  Share2,
  Trash2,
} from 'lucide-react';
import { moderator, normalize, since, type Post } from '@/lib/model';
import { share, useApp } from './core';
import {
  Add,
  Empty,
  Face,
  formFields,
  ImagePicker,
  Modal,
  Name,
  RichText,
  SectionHeading,
  Submit,
  Tabs,
  MediaImg,
} from './shared';
import { SearchBox } from './navigation';
import { Upcoming, DiscoverGroups } from './widgets';

function PostOptions({ post }: { post: Post }) {
  const {
    data: { me },
    change,
    open,
    go,
    id,
    toast,
  } = useApp();
  const [show, setShow] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    const close = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setShow(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShow(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [show]);
  const remove = () =>
    open({
      kind: 'confirm',
      title: 'Excluir publicação?',
      text: 'A publicação e todos os comentários serão excluídos do mural.',
      label: 'Excluir',
      confirm: async () => {
        if (await change({ op: 'removePost', id: post.id })) {
          if (id) go('mural');
          else open(null);
          toast('Publicação excluída');
        }
      },
    });
  return (
    <div className="options" ref={menu}>
      <button
        className="icon-button dots"
        aria-label="Opções da publicação"
        aria-expanded={show}
        onClick={() => setShow(!show)}
      >
        <Ellipsis size={22} />
      </button>
      {show && (
        <div className="pop-menu" onClick={() => setShow(false)}>
          <button onClick={() => void change({ op: 'react', id: post.id, kind: 'save', on: !post.saved })}>
            <Bookmark size={16} />
            {post.saved ? 'Remover dos salvos' : 'Salvar publicação'}
          </button>
          <button onClick={() => void share(post.title || 'Motora Barretos', `mural/${post.id}`, toast)}>
            <Share2 size={16} />
            Compartilhar
          </button>
          {(me.id === post.userId || (me.role === 'admin' && post.userId === 'central')) && (
            <button onClick={() => open({ kind: 'post', id: post.id })}>
              <Pencil size={16} />
              Editar
            </button>
          )}
          {moderator(me) && (
            <button onClick={() => void change({ op: 'pin', id: post.id, on: !post.pinned })}>
              {post.pinned ? <PinOff size={16} /> : <Pin size={16} />}{' '}
              {post.pinned ? 'Desafixar' : 'Fixar no topo'}
            </button>
          )}
          {(me.id === post.userId || moderator(me)) && (
            <button className="red" onClick={remove}>
              <Trash2 size={16} />
              Excluir
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Comments({ post }: { post: Post }) {
  const { data, person, change, open, working } = useApp();
  const [text, set] = useState('');
  const container = useRef<HTMLDivElement>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || working) return;
    if (await change({ op: 'comment', id: post.id, body: text.trim() })) {
      set('');
      requestAnimationFrame(() => {
        if (container.current) container.current.scrollTop = container.current.scrollHeight;
      });
    }
  };
  return (
    <div className="comments">
      <div ref={container} className="comment-list">
        {post.comments.map((c) => (
          <div className="comment" key={c.id}>
            <button
              aria-label={person(c.userId).name}
              onClick={() => open({ kind: 'person', id: c.userId })}
            >
              <Face user={person(c.userId)} size={32} />
            </button>
            <div>
              <strong>{person(c.userId).name}</strong>
              <small>{since(c.created, data.now)}</small>
              <p>
                <RichText text={c.body} />
              </p>
            </div>
            {(c.userId === data.me.id || moderator(data.me)) && (
              <button
                className="icon-button"
                aria-label="Excluir comentário"
                onClick={() =>
                  open({
                    kind: 'confirm',
                    title: 'Excluir comentário?',
                    text: 'O comentário será removido do mural.',
                    label: 'Excluir',
                    confirm: async () => {
                      if (await change({ op: 'removeComment', id: c.id })) open(null);
                    },
                  })
                }
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ))}
        {!post.comments.length && <p className="secondary">Seja o primeiro a comentar.</p>}
      </div>
      <form onSubmit={submit} className="comment-input">
        <Face user={data.me} size={33} />
        <div>
          <input
            value={text}
            maxLength={1200}
            onChange={(e) => set(e.target.value)}
            placeholder="Escreva um comentário..."
            aria-label="Comentário"
          />
          <button disabled={!text.trim() || working} aria-label="Enviar comentário">
            <SendHorizontal size={19} />
          </button>
        </div>
      </form>
    </div>
  );
}
export function PostCard({ post, detail = false }: { post: Post; detail?: boolean }) {
  const { person, open, go, data, change, toast } = useApp();
  const [comments, setComments] = useState(detail);
  const [expanded, setExpanded] = useState(detail);
  const author = person(post.userId);
  const react = async (kind: 'like' | 'save') => {
    const on = kind === 'like' ? !post.liked : !post.saved;
    if ((await change({ op: 'react', kind, on, id: post.id })) && kind === 'save')
      toast(on ? 'Publicação salva' : 'Removida dos salvos');
  };
  return (
    <article className="surface post">
      <div className="post-meta">
        <button className="author" onClick={() => open({ kind: 'person', id: author.id })}>
          <Face user={author} size={43} />
          <span>
            <Name user={author} />
            <small>{since(post.created, data.now)}</small>
          </span>
        </button>
        {post.pinned && (
          <span className="pin">
            <Pin size={13} strokeWidth={2.35} />
            Fixado
          </span>
        )}
        <PostOptions post={post} />
      </div>
      <div className="post-copy">
        {post.title && (
          <h3>
            {detail ? post.title : <button onClick={() => go('mural', post.id)}>{post.title}</button>}
          </h3>
        )}
        <p>
          <RichText
            text={!expanded && post.body.length > 380 ? post.body.slice(0, 378) + '…' : post.body}
          />
          {!expanded && post.body.length > 380 && (
            <button className="text-link" onClick={() => setExpanded(true)}>
              {' '}
              Ler mais
            </button>
          )}
        </p>
      </div>
      {post.photo && (
        <button
          className="post-image"
          aria-label="Ampliar imagem"
          onClick={() => open({ kind: 'image', url: post.photo! })}
        >
          <MediaImg loading="lazy" src={post.photo} alt={post.title || 'Foto da publicação'} />
        </button>
      )}
      <div className="reactions">
        <button
          onClick={() => void react('like')}
          aria-label={post.liked ? 'Descurtir' : 'Curtir'}
          aria-pressed={post.liked}
          className={post.liked ? 'liked' : ''}
        >
          <Heart fill={post.liked ? 'currentColor' : 'none'} />
          {post.likes}
        </button>
        <button onClick={() => setComments(!comments)} aria-label="Comentários" aria-expanded={comments}>
          <MessageCircle />
          {post.comments.length}
        </button>
        <button
          onClick={() => void share(post.title || 'Motora Barretos', `mural/${post.id}`, toast)}
          aria-label="Compartilhar"
        >
          <Share2 />
          <span>Compartilhar</span>
        </button>
        <button
          onClick={() => void react('save')}
          aria-pressed={post.saved}
          aria-label={post.saved ? 'Remover dos salvos' : 'Salvar publicação'}
          className={post.saved ? 'saved' : ''}
        >
          {post.saved ? <BookmarkCheck /> : <Bookmark />}
        </button>
      </div>
      {comments && <Comments post={post} />}
    </article>
  );
}
export function Bulletin() {
  const { data, open, go } = useApp();
  return (
    <section className="bulletin">
      <SectionHeading icon={Megaphone} title="Mural de avisos">
        <Add label="Publicar" onClick={() => open({ kind: 'post' })} />
      </SectionHeading>
      <div className="feed">
        {data.posts.slice(0, 3).map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
        {!data.posts.length && (
          <div className="surface">
            <Empty
              icon={Megaphone}
              title="O mural está livre"
              text="Compartilhe uma novidade com a comunidade."
            />
          </div>
        )}
        <button className="button ghost wide" onClick={() => go('mural')}>
          Ver mural completo
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
export function Board() {
  const { data, open, page, id, go } = useApp();
  const [selection, setTab] = useState<'Todos' | 'Meus' | 'Salvos'>('Todos');
  const tab = page === 'salvos' ? 'Salvos' : selection;
  const [search, setSearch] = useState('');
  const list = data.posts.filter((p) =>
    id
      ? p.id === id
      : (tab === 'Todos' || (tab === 'Meus' && p.userId === data.me.id) || (tab === 'Salvos' && p.saved)) &&
        normalize(p.title + ' ' + p.body).includes(normalize(search)),
  );
  return (
    <div className="two-col">
      <div className="board-main">
        {id ? (
          <button className="back-link" onClick={() => go('mural')}>
            <ArrowLeft size={18} />
            Voltar ao mural
          </button>
        ) : (
          <>
            <div className="toolbar">
              <Tabs
                items={['Todos', 'Meus', 'Salvos'] as const}
                value={tab}
                select={(value) => {
                  if (page === 'salvos' && value !== 'Salvos') go('mural');
                  setTab(value);
                }}
              />
              <Add label="Publicar" onClick={() => open({ kind: 'post' })} />
            </div>
            <SearchBox value={search} set={setSearch} placeholder="Buscar no mural" />
          </>
        )}
        <div className="feed">
          {list.map((p) => (
            <PostCard key={p.id} post={p} detail={!!id} />
          ))}
          {!list.length && (
            <div className="surface">
              <Empty
                icon={Megaphone}
                title={id ? 'Publicação indisponível' : 'Nenhuma publicação aqui'}
                text={
                  tab === 'Salvos'
                    ? 'Use o marcador nas publicações para salvá-las.'
                    : 'Confira os outros avisos da comunidade.'
                }
              >
                <button
                  className="see"
                  onClick={() => {
                    setSearch('');
                    setTab('Todos');
                    go('mural');
                  }}
                >
                  Ver mural completo
                  <ArrowRight size={16} />
                </button>
              </Empty>
            </div>
          )}
        </div>
      </div>
      <aside className="rail">
        <Upcoming />
        <DiscoverGroups />
      </aside>
    </div>
  );
}
export function WritePost({ postId }: { postId?: string }) {
  const { data, open, change, go, toast, person } = useApp();
  const old = data.posts.find((p) => p.id === postId);
  const [official, setOfficial] = useState(old?.userId === 'central');
  const author = official ? person('central') : data.me;
  const [file, set] = useState<File | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const get = formFields(e);
    if (!get('body')) {
      toast('Escreva o comunicado antes de publicar.', true);
      return;
    }
    const result = await change(
      {
        op: 'post',
        id: old?.id,
        title: get('title'),
        body: get('body'),
        pinned: !!get('pinned'),
        official,
      },
      file,
    );
    if (result?.id) {
      go('mural', result.id);
      toast(old ? 'Publicação atualizada' : 'Publicado no mural');
    }
  }
  return (
    <Modal title={old ? 'Editar publicação' : 'Publicar no mural'} close={() => open(null)}>
      <form className="fields" onSubmit={submit}>
        <div className="author">
          <Face user={author} size={40} />
          <span>
            <Name user={author} />
            <small>Visível para toda a comunidade</small>
          </span>
        </div>
        <label>
          Título <span>(opcional)</span>
          <input
            data-focus
            name="title"
            maxLength={96}
            defaultValue={old?.title}
            placeholder="Assunto do aviso"
          />
        </label>
        <label>
          Mensagem
          <textarea
            name="body"
            maxLength={3500}
            rows={5}
            required
            defaultValue={old?.body}
            placeholder="O que você quer compartilhar?"
          />
        </label>
        <ImagePicker file={file} set={set} preview={old?.photo} />
        {!old && data.me.role === 'admin' && (
          <label className="check-field">
            <input
              type="checkbox"
              checked={official}
              onChange={(e) => setOfficial(e.currentTarget.checked)}
            />
            Assinar como Motora Barretos
          </label>
        )}
        {moderator(data.me) && (
          <label className="check-field">
            <input type="checkbox" name="pinned" defaultChecked={old?.pinned} />
            Fixar no topo do mural
          </label>
        )}
        <Submit>{old ? 'Salvar alterações' : 'Publicar'}</Submit>
      </form>
    </Modal>
  );
}
