import 'dotenv/config';
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createAgent } from './agent.mjs';

const files = new Map();
const clients = new Set();
let paused = false, resume = () => {}, pendingAsk = null;
const waitIfPaused = () => (paused ? new Promise((r) => { resume = r; }) : Promise.resolve());

const broadcast = (event, data) => {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
};

const say = (text) => broadcast('message', { who: 'Jarvis', text });
const ask = (question) => {
  say(question);
  return new Promise((resolve) => { pendingAsk = resolve; });
};

let handlePromise = null;
const getHandler = () => (handlePromise ??= createAgent({ files, say, ask, waitIfPaused }));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/text') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { text } = JSON.parse(body);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
    if (!text?.trim()) return;
    broadcast('message', { who: 'You', text });
    if (pendingAsk) { const r = pendingAsk; pendingAsk = null; return r(text); }
    try { await (await getHandler())(text); }
    catch (e) { say(`Error: ${e.message}`); }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/file') {
    const name = decodeURIComponent(url.searchParams.get('name') || 'upload.bin');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const dest = join(tmpdir(), `${Date.now()}-${name}`);
    await writeFile(dest, Buffer.concat(chunks));
    files.set(name.toLowerCase(), dest);
    say(`Uploaded ${name}.`);
    return res.writeHead(200).end('ok');
  }

  if (req.method === 'POST' && url.pathname === '/api/toggle') {
    paused = !paused;
    if (!paused) resume();
    broadcast('paused', paused);
    return res.writeHead(200).end('ok');
  }

  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!['index.html', 'renderer.js'].includes(file)) return res.writeHead(404).end('Not found');
  try {
    const content = await readFile(file);
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' }).end(content);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(process.env.PORT || 3000, () => console.log('Jarvis web server running'));