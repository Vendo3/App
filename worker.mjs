import health from './api/health.js';
import assiduidade from './api/assiduidade.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const handler = url.pathname === '/api/health' ? health :
      url.pathname === '/api/assiduidade' ? assiduidade : undefined;
    if (!handler) return new Response('Página inexistente.', { status: 404 });

    const req = {
      method: request.method,
      headers: Object.fromEntries(request.headers),
      query: Object.fromEntries(url.searchParams)
    };
    if (handler === assiduidade && request.method === 'POST' && request.body) {
      const reader = request.body.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      let body = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16384) {
          await reader.cancel();
          return Response.json({ erro: 'Pedido demasiado grande.' }, { status: 413 });
        }
        body += decoder.decode(value, { stream: true });
      }
      try {
        req.body = JSON.parse(body + decoder.decode());
      } catch {
        return Response.json({ erro: 'JSON inválido.' }, { status: 400 });
      }
    }

    const headers = new Headers();
    let status = 200;
    const res = {
      setHeader(name, value) { headers.set(name, value); },
      status(code) { status = code; return this; },
      json(body) { return Response.json(body, { status, headers }); }
    };
    return handler(req, res, env);
  }
};
