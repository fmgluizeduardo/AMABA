// Confere o formato de cada ação recebida antes de executá-la.
import { z } from 'zod';

const id = z.string().min(1).max(80);
const on = z.boolean();
const title = z.string().trim().min(3).max(96);
const body = z.string().trim().min(1).max(3500);
const label = z.string().trim().min(3).max(50);
const messageId = z.number().int().positive().max(2147483647);
const link = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  });
const position = {
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
};
export const commands = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('alarm'),
    place: z.string().trim().min(3).max(120),
    kind: z.enum(['multa', 'acidente', 'seguranca', 'via', 'outro']),
    note: z.string().trim().max(300),
    ...position,
  }),
  z.object({ op: z.literal('alarmAck'), id: messageId, answer: z.enum(['saindo', 'ciente']) }),
  z.object({ op: z.literal('alarmEnd'), id: messageId, reason: z.enum(['liberado', 'falso']) }),
  z.object({
    op: z.literal('report'),
    kind: z.enum(['denuncia', 'sugestao', 'reclamacao', 'cadastro']),
    title,
    body: z.string().trim().min(10).max(5000),
    place: z.string().trim().max(160),
    involved: z.string().trim().max(300),
    happened: z.number().int().positive().max(4102444800000).optional(),
    ...position,
  }),
  z.object({
    op: z.literal('reportNote'),
    id: messageId,
    body: z.string().trim().max(3000),
    status: z.enum(['recebida', 'analise', 'concluida', 'arquivada']).optional(),
  }),
  z.object({ op: z.literal('newInvite') }),
  z.object({ op: z.literal('alerts') }),
  z.object({ op: z.literal('group'), name: label, description: z.string().trim().max(350) }),
  z.object({ op: z.literal('removeGroup'), id }),
  z.object({ op: z.literal('join'), id, on }),
  z.object({ op: z.literal('direct'), id }),
  z.object({
    op: z.literal('message'),
    roomId: id,
    body: z.string().trim().max(3500),
    replyTo: messageId.optional(),
    duration: z.number().int().min(0).max(3600).optional(),
  }),
  z.object({ op: z.literal('read'), roomId: id, id: messageId }),
  z.object({ op: z.literal('typing'), roomId: id }),
  z.object({ op: z.literal('removeMessage'), id: messageId }),
  z.object({
    op: z.literal('post'),
    id: id.optional(),
    title: z.string().trim().max(96),
    body,
    pinned: on.optional(),
    official: on.optional(),
  }),
  z.object({ op: z.literal('pin'), id, on }),
  z.object({ op: z.literal('react'), id, kind: z.enum(['like', 'save']), on }),
  z.object({ op: z.literal('comment'), id, body: z.string().trim().min(1).max(1200) }),
  z.object({ op: z.literal('removePost'), id }),
  z.object({ op: z.literal('removeComment'), id }),
  z.object({
    op: z.literal('activity'),
    title,
    description: body,
    place: z.string().trim().min(2).max(140),
    kind: z.enum(['reuniao', 'evento', 'acao']),
    start: z.number().int().positive(),
    link,
    roomId: id.optional(),
  }),
  z.object({ op: z.literal('participate'), id, on }),
  z.object({ op: z.literal('removeActivity'), id }),
]);
export type Command = z.infer<typeof commands>;
