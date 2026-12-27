if (!window.jarvis) {
  const es = new EventSource('/api/events');
  const post = (url, body, headers) => fetch(url, { method: 'POST', body, headers });
  window.jarvis = {
    onMessage: (cb) => es.addEventListener('message', (e) => cb(JSON.parse(e.data))),
    onPaused: (cb) => es.addEventListener('paused', (e) => cb(JSON.parse(e.data))),
    onStatus: () => {},
    toggle: () => post('/api/toggle'),
    text: (text) => post('/api/text', JSON.stringify({ text }), { 'Content-Type': 'application/json' }),
    file: async (f) => post('/api/file?name=${encodeURLComponent(f.name)}', await f.arrayBuffer()),
  audio: async () => { throw new Error('use text box in web mode'); },
  };
}
const $ = (id) => document.getElementById(id);
let listening = false, paused = false, mic;
const setStatus = (t) => { $('status').textContent = t; };

const level = document.createElement('div');
level.style.cssText = 'height:4px;width:0;background:#6750d8;border-radius:2px;transition:width .1s';
document.querySelector('header').after(level);

jarvis.onMessage(({ who, text }) => {
  const p = document.createElement('p');
  p.textContent = `${who}: ${text}`;
  $('log').append(p);
  p.scrollIntoView();
  if (who === 'Jarvis') speechSynthesis.speak(new SpeechSynthesisUtterance(text));
});
jarvis.onStatus(setStatus);
jarvis.onPaused((p) => {
  paused = p;
  $('pause').textContent = p ? 'Resume' : 'Pause';
  setStatus(p ? 'Paused' : listening ? 'Listening' : 'Mic off');
});
$('pause').onclick = () => jarvis.toggle();
$('form').onsubmit = (e) => { e.preventDefault(); jarvis.text($('box').value); $('box').value = ''; };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); [...e.dataTransfer.files].forEach(jarvis.file); });

async function startMic() {
  setStatus('Asking for microphone…');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.resume();
    const node = ctx.createScriptProcessor(4096, 1, 1);
    let chunks = [], quiet = 0, previous;
    node.onaudioprocess = (e) => {
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      const rms = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length);
      if (speechSynthesis.speaking) { chunks = []; level.style.width = '0'; return; } // ignore our own voice
      level.style.width = Math.min(100, rms * 1500) + '%';
      const loud = rms > 0.015;
      if (loud) { if (!chunks.length && previous) chunks.push(previous); quiet = 0; } else quiet++;
      previous = data;
      if (loud || chunks.length) chunks.push(data);
      if (chunks.length && (quiet >= 4 || chunks.length > 100)) {
        const all = new Float32Array(chunks.length * 4096);
        chunks.forEach((c, i) => all.set(c, i * 4096));
        chunks = [];
        jarvis.audio(all).catch((err) => setStatus(`Speech error: ${err.message}`));
      }
    };
    ctx.createMediaStreamSource(stream).connect(node);
    node.connect(ctx.destination);
    mic = { stream, ctx, node };
    listening = true;
    $('mic').textContent = 'Stop mic';
    setStatus(paused ? 'Paused' : 'Listening');
  } catch (e) {
    setStatus(e.name === 'NotAllowedError' || e.name === 'NotFoundError'
      ? 'No mic access. Windows Settings → Privacy → Microphone: allow desktop apps.'
      : `Mic error: ${e.message}`);
  }
}

function stopMic() {
  mic.node.disconnect();
  mic.stream.getTracks().forEach((t) => t.stop());
  mic.ctx.close();
  mic = null;
  listening = false;
  level.style.width = '0';
  $('mic').textContent = 'Start mic';
  setStatus(paused ? 'Paused' : 'Mic off');
}

$('mic').onclick = () => (listening ? stopMic() : startMic());
