import "server-only";

type Send = (event: string, data: unknown, id?: number) => void;

/**
 * Server-Sent Events response. `setup` subscribes to updates and returns a
 * cleanup function; it runs until the browser disconnects.
 */
export function sseResponse(request: Request, setup: (send: Send) => (() => void) | Promise<() => void>) {
  const encoder = new TextEncoder();
  let cleanup: (() => void) | undefined;
  let ping: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        cleanup?.();
        try { controller.close(); } catch { /* already closed */ }
      };
      const send: Send = (event, data, id) => {
        if (closed) return;
        const idLine = id !== undefined ? `id: ${id}\n` : "";
        controller.enqueue(encoder.encode(`${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      request.signal.addEventListener("abort", close);
      ping = setInterval(() => { if (!closed) controller.enqueue(encoder.encode(": ping\n\n")); }, 25000);
      controller.enqueue(encoder.encode("retry: 3000\n\n"));
      cleanup = await setup(send);
      if (request.signal.aborted) close();
    },
    cancel() {
      clearInterval(ping);
      cleanup?.();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
