// Uy Wi-Fi'sidagi telefonda sinash: http va https birga. Giroskop faqat https'da ishlaydi.
// Sertifikat shu kompyuterda yasaladi, shuning uchun telefon bir marta ogohlantiradi.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import tls from 'node:tls';
import { createApp } from '../server/app.js';

const port = Number(process.env.PORT) || 3100, secure = Number(process.env.HTTPS_PORT) || port + 343;
const ip = Object.values(networkInterfaces()).flat().find((n) => n.family === 'IPv4' && !n.internal)?.address ?? '127.0.0.1';
const dir = new URL('../.cert/', import.meta.url).pathname, base = decodeURIComponent(`${dir}${ip}`);
if (!existsSync(`${base}.key`)) {
  mkdirSync(decodeURIComponent(dir), { recursive: true });
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-subj', '/CN=Gazni bos', '-addext', `subjectAltName=IP:${ip},DNS:localhost`,
    '-keyout', `${base}.key`, '-out', `${base}.pem`], { stdio: 'ignore' });
}
const { http } = createApp();
// Telefon eski http manzilni ochsa, https'ga o'tkaziladi: u yerda giroskop ishlamaydi. Kompyuterning o'zi (localhost) http'da qoladi.
const handlers = http.listeners('request').slice();
http.removeAllListeners('request');
http.on('request', (req, res) => {
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  if (!req.socket.encrypted && host === ip && req.method === 'GET' && !req.url.startsWith('/socket.io')) {
    res.writeHead(302, { location: `https://${ip}:${secure}${req.url}`, 'cache-control': 'no-store' });
    return res.end();
  }
  for (const handle of handlers) handle.call(http, req, res);
});
http.listen(port, '0.0.0.0', () => console.log(`Kompyuterda: http://localhost:${port}`));
tls.createServer({ key: readFileSync(`${base}.key`), cert: readFileSync(`${base}.pem`), ALPNProtocols: ['http/1.1'] }, (socket) => http.emit('connection', socket))
  .on('tlsClientError', () => {})
  .listen(secure, '0.0.0.0', () => console.log(`Telefonda:   https://${ip}:${secure}`));
