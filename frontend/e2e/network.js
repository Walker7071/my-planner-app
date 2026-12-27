import http from 'node:http';

/** Browsers treat every name under localhost as safe, so the service worker and the storage work as under https. */
export const PHONE = { host: 'phone.localhost', login: 'student@example.com' };

/**
 * Stands between the phone and the server, as Tailscale does: it adds who is asking, and answers for a program that is off.
 * `mode`: 'on'; 'off' for a program that does not run; 'silent' for a computer that does not answer; 'lost' for answers that do
 * not make it back. `version`: pretends that the program was replaced by another one.
 */
export async function openNetwork(target) {
  const network = { mode: 'on', login: PHONE.login, seen: [], version: null };
  const server = http.createServer((request, response) => {
    const api = request.url.startsWith('/api/');
    if (api) network.seen.push(`${request.method} ${request.url.slice(5)}`);
    if (network.mode === 'silent') return;
    if (network.mode === 'off') { response.writeHead(502).end(); return; }
    if (network.version) for (const name of ['if-none-match', 'if-modified-since']) delete request.headers[name]; // a whole answer is needed
    const headers = { ...request.headers, ...(network.version && { 'accept-encoding': 'identity' }), 'x-forwarded-for': '100.64.0.7', 'x-forwarded-host': request.headers.host, 'x-forwarded-proto': 'https', 'tailscale-user-login': network.login };
    const out = http.request(target + request.url, { method: request.method, headers }, (answer) => {
      if (network.mode === 'lost' && api) { answer.resume(); answer.on('end', () => response.destroy()); return; }
      if (network.version && request.url === '/sw.js') {
        const parts = [];
        answer.on('data', (part) => parts.push(part));
        answer.on('end', () => response.writeHead(200, { 'content-type': 'text/javascript' }).end(Buffer.concat(parts).toString().replace(/planner-\w+/, `planner-${network.version}`)));
        return;
      }
      response.writeHead(answer.statusCode, answer.headers);
      answer.pipe(response);
    });
    out.on('error', () => response.destroy());
    request.pipe(out);
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  network.url = `http://${PHONE.host}:${server.address().port}`;
  network.close = () => { server.closeAllConnections(); return new Promise((resolve) => { server.close(resolve); }); };
  return network;
}
