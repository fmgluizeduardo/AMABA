// Confere, reduz e guarda fotos e áudios.
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { db } from '@/db';
import { media } from '@/db/schema';
import { maxBytes } from '@/lib/model';
import { check } from './security';

type Place = { roomId?: string | null; restricted?: boolean };
/** Confere o tipo real do arquivo pelos primeiros bytes e prepara o registro para o banco. */
export async function prepare(
  file: File,
  ownerId: string,
  { roomId = null, restricted = false }: Place = {},
) {
  check(file.size > 0 && file.size <= maxBytes, 'O arquivo deve ter até 3,9 MB.');
  const bytes = Buffer.from(await file.arrayBuffer());
  const head = bytes.subarray(0, 16);
  const matches = (signature: string, offset = 0) =>
    head.toString('ascii', offset, offset + signature.length) === signature;
  let mime = '';
  if (head.subarray(0, 3).toString('hex') === 'ffd8ff') mime = 'image/jpeg';
  else if (head.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') mime = 'image/png';
  else if (matches('RIFF') && matches('WEBP', 8)) mime = 'image/webp';
  else if (matches('GIF87a') || matches('GIF89a')) mime = 'image/gif';
  else if (head.subarray(0, 4).toString('hex') === '1a45dfa3') mime = 'audio/webm';
  else if (matches('ftyp', 4)) mime = 'audio/mp4';
  else if (matches('OggS')) mime = 'audio/ogg';
  else if (matches('RIFF') && matches('WAVE', 8)) mime = 'audio/wav';
  else if (matches('ID3') || (head[0] === 255 && (head[1] & 224) === 224)) mime = 'audio/mpeg';
  check(
    mime && (roomId || mime.startsWith('image/')),
    'Arquivo inválido. Use uma imagem ou uma mensagem de voz compatível.',
  );
  return stored(bytes, mime, ownerId, roomId, restricted);
}
function stored(data: Buffer, mime: string, ownerId: string, roomId: string | null, restricted: boolean) {
  const id = randomUUID();
  return {
    url: `/api/media/${id}`,
    record: { id, ownerId, roomId, restricted, mime, data },
    audio: mime.startsWith('audio/'),
  };
}
/** Fotos da ficha: a imagem inteira fica restrita; da selfie sai a miniatura usada como foto do perfil. */
export async function document(file: File, ownerId: string, withAvatar: boolean) {
  check(file.size > 0 && file.size <= maxBytes, 'Cada foto deve ter até 3,9 MB.');
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 }).rotate();
    const full = await source
      .clone()
      .resize({ width: 1900, height: 1900, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    const small = withAvatar
      ? await source
          .clone()
          .resize(320, 320, { fit: 'cover', position: 'attention' })
          .webp({ quality: 82 })
          .toBuffer()
      : null;
    return {
      full: stored(full, 'image/jpeg', ownerId, null, true),
      avatar: small && stored(small, 'image/webp', ownerId, null, false),
    };
  } catch {
    check(false, 'Não foi possível ler uma das fotos. Envie em JPG, PNG ou WebP.');
  }
}
export const mediaId = (url?: string | null) =>
  url?.startsWith('/api/media/') ? url.slice('/api/media/'.length) : null;
export async function discard(url?: string | null) {
  const id = mediaId(url);
  if (id) await db.delete(media).where(eq(media.id, id));
}
