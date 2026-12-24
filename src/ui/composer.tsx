// Campo de escrever: texto, foto, áudio e localização.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Camera,
  Check,
  FileAudio2,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Mic,
  Paperclip,
  SendHorizontal,
  Smile,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { duration, maxBytes, type Message } from '@/lib/model';
import { errorText, prepareImage, send, useApp } from './core';
import { LocalPreview } from './shared';

const emojis = [
  '👍',
  '👏',
  '🙌',
  '🤝',
  '👊',
  '🙏',
  '😊',
  '😂',
  '❤️',
  '🚗',
  '🚦',
  '📍',
  '⚠️',
  '✅',
  '☕',
  '💪',
];
export const excerpt = (m: Message) =>
  m.kind === 'image' ? 'Foto' : m.kind === 'audio' ? 'Áudio' : m.body;
export function Composer({
  roomId,
  reply,
  clear,
  sent,
}: {
  roomId: string;
  reply: Message | null;
  clear: () => void;
  sent: () => void;
}) {
  const { person, change, toast, offline } = useApp();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [menu, setMenu] = useState<'emoji' | 'file' | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recordingRef = useRef<MediaRecorder | null>(null);
  const microphone = useRef<MediaStream | null>(null);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);
  const mounted = useRef(true);
  const lastTyped = useRef(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLFormElement>(null);
  const canSend = !!file || !!text.trim();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (interval.current) clearInterval(interval.current);
      const rec = recordingRef.current;
      if (rec) {
        rec.onstop = null;
        if (rec.state !== 'inactive') rec.stop();
      }
      microphone.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (reply) area.current?.focus();
  }, [reply]);
  useEffect(() => {
    const enter = area.current;
    if (enter) {
      enter.style.height = 'auto';
      enter.style.height = `${Math.min(118, enter.scrollHeight)}px`;
    }
  }, [text]);
  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menu]);
  function typed(value: string) {
    setText(value);
    if (value && Date.now() - lastTyped.current > 2600) {
      lastTyped.current = Date.now();
      void send({ op: 'typing', roomId }).catch(() => {});
    }
  }
  async function choose(input: HTMLInputElement, photo: boolean) {
    setMenu(null);
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    setBusy(true);
    try {
      if (!photo && selected.size > maxBytes) throw new Error('Selecione um áudio de até 3,9 MB.');
      setFile(photo ? await prepareImage(selected) : selected);
      setSeconds(0);
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setBusy(false);
    }
  }
  function stop(cancel: boolean) {
    if (interval.current) clearInterval(interval.current);
    const recorder = recordingRef.current;
    if (recorder && recorder.state !== 'inactive') {
      if (cancel) recorder.onstop = null;
      recorder.stop();
    }
    microphone.current?.getTracks().forEach((t) => t.stop());
    if (cancel) setSeconds(0);
    setRecording(false);
  }
  async function record() {
    if (recording || busy) return;
    setMenu(null);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast('Gravação indisponível neste navegador. Selecione um áudio do aparelho.');
      audio.current?.click();
      return;
    }
    setBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      microphone.current = stream;
      // AAC first: it plays on both iPhone and Android.
      const type = [
        'audio/mp4;codecs=mp4a.40.2',
        'audio/mp4',
        'audio/webm;codecs=opus',
        'audio/ogg;codecs=opus',
        'audio/webm',
      ].find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(
        stream,
        type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined,
      );
      recordingRef.current = recorder;
      const chunks: Blob[] = [];
      const start = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (interval.current) clearInterval(interval.current);
        if (!mounted.current) return;
        setRecording(false);
        const mime = recorder.mimeType || type || chunks[0]?.type || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new File(chunks, `mensagem.${ext}`, { type: mime });
        if (!blob.size || blob.size > maxBytes) {
          toast('Não foi possível salvar. Grave um áudio menor.', true);
          return;
        }
        setSeconds(Math.max(1, Math.round((Date.now() - start) / 1000)));
        setFile(blob);
      };
      recorder.onerror = () => {
        stop(true);
        toast('A gravação foi interrompida.', true);
      };
      recorder.start();
      setRecording(true);
      setSeconds(0);
      interval.current = setInterval(() => {
        const value = Math.floor((Date.now() - start) / 1000);
        setSeconds(value);
        if (value >= 120) stop(false);
      }, 250);
    } catch {
      microphone.current?.getTracks().forEach((t) => t.stop());
      toast('Permita o microfone nas configurações ou use o clipe para anexar um áudio.', true);
    } finally {
      setBusy(false);
    }
  }
  function locate() {
    setMenu(null);
    if (!navigator.geolocation) {
      toast('Localização indisponível neste dispositivo.', true);
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const marker = `Minha localização: https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        setText((t) => (t ? `${t}\n${marker}` : marker));
        setBusy(false);
      },
      () => {
        setBusy(false);
        toast('Não foi possível obter a localização. Confira as permissões.', true);
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!canSend || busy || recording || offline) return;
    setBusy(true);
    setMenu(null);
    const result = await change(
      { op: 'message', roomId, body: text.trim(), duration: seconds, replyTo: reply?.id },
      file,
    );
    if (result && mounted.current) {
      setText('');
      setSeconds(0);
      setFile(null);
      clear();
      sent();
      if (window.matchMedia('(pointer:fine)').matches) area.current?.focus();
    }
    setBusy(false);
  }
  return (
    <form className="composer" ref={box} onSubmit={submit}>
      {reply && (
        <div className="reply-preview">
          <div>
            <b>{person(reply.userId).name}</b>
            <span className="ellipsis">{excerpt(reply)}</span>
          </div>
          <button className="icon-button" type="button" aria-label="Cancelar resposta" onClick={clear}>
            <X size={19} />
          </button>
        </div>
      )}
      {file && (
        <div className="attachment-preview">
          <LocalPreview file={file} alt="Imagem anexada" />
          <button
            type="button"
            className="icon-button"
            onClick={() => {
              setFile(null);
              setSeconds(0);
            }}
            aria-label="Remover anexo"
          >
            <Trash2 size={19} />
          </button>
        </div>
      )}
      <input
        type="file"
        aria-label="Selecionar foto"
        accept="image/*"
        hidden
        ref={gallery}
        onChange={(e) => void choose(e.currentTarget, true)}
      />
      <input
        type="file"
        aria-label="Tirar foto"
        accept="image/*"
        capture="environment"
        hidden
        ref={camera}
        onChange={(e) => void choose(e.currentTarget, true)}
      />
      <input
        type="file"
        aria-label="Selecionar áudio"
        accept="audio/*"
        hidden
        ref={audio}
        onChange={(e) => void choose(e.currentTarget, false)}
      />
      {recording ? (
        <div className="record-strip">
          <button
            type="button"
            className="icon-button red"
            onClick={() => stop(true)}
            aria-label="Cancelar gravação"
          >
            <Trash2 size={21} />
          </button>
          <strong>
            <i />
            {duration(seconds)}
          </strong>
          <span>Gravando áudio</span>
          <button
            type="button"
            className="stop-record"
            onClick={() => stop(false)}
            aria-label="Parar gravação"
            title="Parar e ouvir"
          >
            <Square size={15} fill="currentColor" />
            Parar
          </button>
        </div>
      ) : (
        <div className="compose-row">
          {menu === 'file' && (
            <div className="pop-menu attachments" onClick={() => setMenu(null)}>
              <button type="button" onClick={() => gallery.current?.click()}>
                <ImageIcon />
                Foto da galeria
              </button>
              <button type="button" onClick={() => camera.current?.click()}>
                <Camera />
                Câmera
              </button>
              <button type="button" onClick={() => audio.current?.click()}>
                <FileAudio2 />
                Arquivo de áudio
              </button>
              <button type="button" onClick={locate}>
                <MapPin />
                Localização
              </button>
            </div>
          )}
          {menu === 'emoji' && (
            <div className="emoji-menu">
              {emojis.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => {
                    typed(text + item);
                    area.current?.focus();
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
          <button
            className="icon-button"
            type="button"
            title="Anexar"
            aria-label="Anexar"
            onClick={() => setMenu(menu === 'file' ? null : 'file')}
            disabled={busy}
          >
            <Paperclip size={22} />
          </button>
          <div className="compose-input">
            <textarea
              ref={area}
              placeholder={file ? 'Adicionar legenda...' : 'Digite uma mensagem...'}
              aria-label="Mensagem"
              rows={1}
              maxLength={3500}
              readOnly={busy}
              value={text}
              onFocus={() => setMenu(null)}
              onChange={(e) => typed(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia('(pointer:fine)').matches
                ) {
                  e.preventDefault();
                  void submit();
                }
                if (e.key === 'Escape') setMenu(null);
              }}
            />
            <button
              type="button"
              className="icon-button"
              aria-label="Emojis"
              onClick={() => setMenu(menu === 'emoji' ? null : 'emoji')}
            >
              <Smile size={21} />
            </button>
          </div>
          {canSend ? (
            <button
              key="send"
              className="send-button"
              disabled={busy || offline}
              aria-label="Enviar mensagem"
            >
              {busy ? <LoaderCircle className="spin" /> : <SendHorizontal size={22} />}
            </button>
          ) : (
            <button
              key="record"
              type="button"
              className="send-button"
              aria-label="Gravar áudio"
              title="Gravar áudio"
              onClick={record}
              disabled={busy}
            >
              {busy ? <LoaderCircle className="spin" /> : <Mic size={23} />}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
