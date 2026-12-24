// Canal aberto que avisa os aparelhos na hora em que algo muda.
import { requireAccount, failure } from '@/server/security';
import { subscribe } from '@/server/live';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const user = await requireAccount();
    const encoder = new TextEncoder();
    let stop: () => void = () => {};
    const stream = new ReadableStream({
      start(controller) {
        let closed = false;
        const send = (text: string) => {
          if (!closed) controller.enqueue(encoder.encode(text));
        };
        const unsubscribe = subscribe(({ audience, typing }) => {
          if (audience && !audience.includes(user.id)) return;
          if (typing && typing.userId === user.id) return;
          send(`data: ${JSON.stringify(typing || { refresh: true })}\n\n`);
        });
        const ping = setInterval(() => send(': ping\n\n'), 12000);
        const timeout = setTimeout(() => stop(), 52000);
        stop = () => {
          if (closed) return;
          closed = true;
          clearInterval(ping);
          clearTimeout(timeout);
          unsubscribe();
          request.signal.removeEventListener('abort', stop);
          try {
            controller.close();
          } catch {
            /* Client disconnected. */
          }
        };
        request.signal.addEventListener('abort', stop, { once: true });
        send('retry: 1600\n: conectado\n\n');
      },
      cancel: () => stop(),
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'private, no-store, no-transform',
        'X-Accel-Buffering': 'no',
        'Content-Encoding': 'identity',
      },
    });
  } catch (e) {
    return failure(e);
  }
}
