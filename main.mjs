import { app, BrowserWindow, ipcMain } from 'electron';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import dotenv from 'dotenv';
import { pipeline } from '@huggingface/transformers';
import { createAgent } from './agent.mjs';

const root = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(root, '.env') });

let win, agent, whisper, pending, busy = false, paused = false, resume = [];
const files = new Map();
const send = (who, text) => win.webContents.send('message', { who, text });
const say = (text) => send('Jarvis', text);
const ask = (q) => { say(q); return new Promise((r) => { pending = r; }); };
const waitIfPaused = () => (paused ? new Promise((r) => resume.push(r)) : Promise.resolve());

function setPaused(value) {
  paused = value;
  if (!paused) resume.splice(0).forEach((r) => r());
  win.webContents.send('paused', paused);
  say(paused ? 'Paused.' : 'Resumed.');
}

async function input(text) {
  text = text.trim();
  if (!text) return;
  send('You', text);
  const word = text.toLowerCase().replace(/[^a-z]/g, '');
  if (word === 'pause' || word === 'resume') return setPaused(word === 'pause');
  if (paused) return say('I am paused. Say resume to continue.');
  if (pending) { const r = pending; pending = null; return r(text); }
  if (busy) return say('Still working on the last command.');
  busy = true;
  try {
    agent ??= await createAgent({ files, say, ask, waitIfPaused });
    await agent(text);
  } catch (e) { say(`Something failed: ${e.message}`); }
  busy = false;
}

ipcMain.on('text', (_e, text) => input(text));
ipcMain.on('toggle', () => setPaused(!paused));
ipcMain.on('file', (_e, path) => {
  const name = basename(path);
  if (name.toLowerCase().startsWith('.env')) return say('I will not accept .env files. They hold secrets.');
  files.set(name.toLowerCase(), path);
  say(`Got ${name}.`);
});
ipcMain.handle('audio', async (_e, samples) => {
  win.webContents.send('status', whisper ? 'Transcribing…' : 'Loading speech model (first time only, may take minutes)…');
  whisper ??= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { dtype: 'q8' });
  const { text } = await (await whisper)(samples);
  win.webContents.send('status', 'Listening');
  if (!/^\s*[\[(]/.test(text)) input(text);
});

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 360, height: 540, alwaysOnTop: true, title: 'Jarvis', autoHideMenuBar: true,
    webPreferences: { preload: join(root, 'preload.cjs') },
  });
  win.setAlwaysOnTop(true, 'floating');
    win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'media'));
  win.webContents.session.setPermissionCheckHandler((_wc, perm) => perm === 'media');
  win.loadFile(join(root, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
