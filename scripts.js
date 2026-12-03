const SCALES = { minor:[0,2,3,5,7,8,10], major:[0,2,4,5,7,9,11], pentatonic: [0, 3, 5, 7, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
const DRUMS = {
  chill: { kick:[0,10],      snare:[4,12], hat:[2,6,10,14] },
  four:  { kick:[0,4,8,12],  snare:[4,12], hat:[2,6,10,14] },
};
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const WORDS_A = ['Night', 'Paper', 'Neon', 'Slow', 'Golden', 'Static', 'Tidal', 'Velvet'];
const WORDS_B = ['Bus', 'Planes', 'Harbor', 'Garden', 'Signal', 'Market', 'Tram', 'Lantern'];

function generateTrack(seed) {
  const rnd = mulberry32(seed);
  let d = 3;
  const lead = Array.from({ length: 16 }, (_, s) => {
    if (rnd() > (s % 4 === 0 ? 0.7 : 0.25)) return null;       // beats are likelier to have a note
    d = Math.min(7, Math.max(0, d + Math.floor(rnd() * 5) - 2));   // walk up or down by up to 2
    return d;
  });
  return {
    id: 'seed-' + seed, seed,
    title: pick(rnd, WORDS_A) + ' ' + pick(rnd, WORDS_B),
    bpm: 70 + Math.floor(rnd() * 70),
    root: 48 + Math.floor(rnd() * 12),
    scale: pick(rnd, Object.keys(SCALES)),
    wave: pick(rnd, ['triangle', 'sine', 'square', 'sawtooth']),
    bars: 8,
    drums: pick(rnd, Object.keys(DRUMS)),
    prog: pick(rnd, [[0, -2, -4, -3], [0, 3, 4, 3], [0, 4, 5, 3], [0, 2, 3, 4]]),
    bass: pick(rnd, [[0, 8], [0, 6, 8, 14], [0, 3, 6, 8, 11, 14]]),
    lead,
  };
}
const TRACKS = [
  { id: 'night-bus', title:'Night Bus', bpm:92, root:57, bars: 8, drums: 'chill', prog:[0, -2, -4, -3], bass: [0, 8], scale:'minor', wave:'triangle',
    lead:[4,null,null,2,null,null,0,null,2,null,4,null,null,null,null,null] },
  { id: 'mango-season', title:'Mango Season', bpm:108, root:60, bars:8, drums:'four', prog:[0,3,4,3], bass:[0,6,8,14],scale:'major', wave:'square',
    lead:[0,null,2,null,4,2,null,4,5,null,4,null,2,null,0,null] },
];
const draft = {
  id: 'draft', 
  title: 'My Track',
  bpm: 100,
  root: 57,
  scale: 'minor',
  wave: 'triangle',
  bars: 4,
  drums: 'chill',
  prog: [0],
  bass: [0, 8],
  lead: [0, null, 2, null, 4, null, 2, null, 0, null, 2, null, 4, null, null, null],
};
TRACKS.push(draft);
const draftIndex = TRACKS.indexOf(draft);
let seeds = [];
try { seeds = JSON.parse(localStorage.getItem('seeds') || '[]'); } catch (e) {}
const saveSeeds = () => { try { localStorage.setItem('seeds', JSON.stringify(seeds)); } catch (e) {} };

function addSeed(seed) {                       // build the track for a seed, once
  const id = 'seed-' + seed;
  let i = TRACKS.findIndex(t => t.id === id);
  if (i < 0) { TRACKS.push(generateTrack(seed)); i = TRACKS.length - 1; }
  return i;
}
function generateNew() {
  let seed;
  do {
    seed = Math.floor(Math.random() * 99999) + 1;
  } while (seeds.includes(seed)); //avoid duplicated seed  
  seeds.push(seed); saveSeeds();
  return addSeed(seed);
}
seeds.forEach(seed => addSeed(seed));          // rebuild saved tracks on load

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;   // a number from 0 up to (not including) 1
  };
}

function degreeToMidi(t, d) {
  const sc = SCALES[t.scale], n = sc.length;
  return t.root + Math.floor(d / n) * 12 + sc[((d % n) + n) % n];
}
const midiToHz = m => 440 * Math.pow(2, (m - 69) / 12);

let ctx, bus, analyser;

function beep(midi) {
    ensureAudio();
    const type = cur >= 0
    ? TRACKS[cur].wave
    : draft.wave;
    note(ctx.currentTime, midi, 0.4, 'triangle');
}

function note(when, midi, dur, type) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = midiToHz(midi);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.2, when + 0.01);   // quick fade in
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur); // fade out
  o.connect(g).connect(bus || ctx.destination);
  o.start(when); o.stop(when + dur + 0.05);
}

let cur = -1, startTime = 0, nextStep = 0, timer = null, playing = false;
const stepDur = t => 60 / t.bpm / 4;
const totalSteps = t => t.bars * 16;
const duration  = t => totalSteps(t) * stepDur(t);      // seconds
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function play(i, offset = 0) {
  ensureAudio();

  clearInterval(timer);

  if (bus) {
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  }

  bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(analyser);
  bus.gain.setTargetAtTime(0.8, ctx.currentTime, 0.03);

  cur = i;
  playing = true;

  const t = TRACKS[i];
  nextStep = Math.floor(offset / stepDur(t));
  startTime = ctx.currentTime + 0.1 - offset;

  ctx.resume();
  timer = setInterval(schedule, 25);

  showMini();
  renderList();
}

function schedule() {
  const t = TRACKS[cur], total = t.bars * 16;
  while (nextStep < total) {
    const when = startTime + nextStep * stepDur(t);
    if (when > ctx.currentTime + 0.2) break;
    if (when >= ctx.currentTime) playStep(t, nextStep, when);
    nextStep++;
  }
  if (nextStep >= total && ctx.currentTime > startTime + total * stepDur(t)) next(true);
} 

let seeking = false;
seek.addEventListener('input',  () => { seeking = true; });
seek.addEventListener('change', () => {
  seeking = false;
  if (cur >= 0) play(cur, seek.value / 1000 * duration(TRACKS[cur]));
});
const g = viz.getContext('2d'), freq = new Uint8Array(64);   // fftSize 128 gives 64 bins
function drawViz() {
  if (!analyser) return;
  analyser.getByteFrequencyData(freq);          // 0..255 per frequency, low to high
  g.clearRect(0, 0, viz.width, viz.height);
  g.fillStyle = '#ff6a3d';
  const n = 28, bw = viz.width / n;
  for (let i = 0; i < n; i++) {
    const h = Math.max(2, freq[i + 1] / 255 * viz.height);
    g.fillRect(i * bw + 1, viz.height - h, bw - 2, h);
  }
}

function tick() {
  drawViz();
  if (cur >= 0) {
    const t = TRACKS[cur], d = duration(t);
    const el = Math.min(Math.max(ctx.currentTime - startTime, 0), d);
    miniTime.textContent = fmt(el) + ' / ' + fmt(d);
    if (!seeking) seek.value = el / d * 1000;
    seek.style.setProperty('--p', (el / d * 100) + '%');
  }
  requestAnimationFrame(tick);
}
tick();

let liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem('liked') || '[]')); } catch (e) {}
const save = () => { try { localStorage.setItem('liked', JSON.stringify([...liked])); } catch (e) {} };

function renderList() {
  list.innerHTML = TRACKS.map((t, i) => `
  <li data-play="${i}" class="${i === cur ? 'on' : ''}">
    <span class="cover" style="--h:${(i * 67 + 200) % 360}"></span>
    <span class="info"><b>${t.title}</b><small>${t.bpm} BPM · ${t.scale}</small></span>
    <button data-like="${t.id}">${liked.has(t.id) ? '♥' : '♡'}</button>
    <button data-queue="${i}">+ Next</button>
  </li>`).join('');
}

let shuffle = false, repeat = 'off';  let radio = false;
const queue = [];

list.addEventListener('click', e => {
  // Favorite button
  const h = e.target.closest('[data-like]');
  if (h) {
    const id = h.dataset.like;

    liked.has(id) ? liked.delete(id) : liked.add(id);

    save();
    renderList();
    return;
  }

  // Add track to queue
  const q = e.target.closest('[data-queue]');
  if (q) {
    const index = Number(q.dataset.queue);

    if (index >= 0 && index < TRACKS.length) {
      queue.push(index);
      showMini();
    }

    return;
  }

  // Play track
  const li = e.target.closest('[data-play]');
  if (li) { activeList = 'all'; play(+li.dataset.play); }
});

renderList();

let noiseBuf;
function ensureAudio() {
  if (ctx) return;
  ctx = new AudioContext();
  analyser = ctx.createAnalyser(); analyser.fftSize = 128;
  analyser.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);   // 1 s of static
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function kick(when) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, when);
  o.frequency.exponentialRampToValueAtTime(45, when + 0.12);   // pitch drop = thump
  g.gain.setValueAtTime(0.9, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.28);
  o.connect(g).connect(bus); o.start(when); o.stop(when + 0.3);
}
function noise(when, dur, type, freq, gain) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  s.connect(f).connect(g).connect(bus); s.start(when); s.stop(when + dur);
}

function playStep(t, step, when) {
  const bar = Math.floor(step / 16), s = step % 16;
  const chord = t.prog[bar % t.prog.length], d = DRUMS[t.drums], dur = 60 / t.bpm / 4;
  if (d.kick.includes(s))  kick(when);
  if (d.snare.includes(s)) noise(when, 0.14, 'bandpass', 1900, 0.35);
  if (d.hat.includes(s))   noise(when, 0.05, 'highpass', 7000, 0.12);
  if (t.bass.includes(s)) {
    let b = degreeToMidi(t, chord);
    while (b > 52) b -= 12;                       // keep the bass low
    note(when, b, dur * 3, 'triangle');
  }
  const l = t.lead[s];
  if (l !== null) note(when, degreeToMidi(t, l + chord) + 12, dur * 2.5, t.wave);
}

function showMini() {
  miniTitle.textContent = cur < 0 ? 'Pick a track' : TRACKS[cur].title;
  miniPlay.textContent = playing ? 'Pause' : 'Play';
  shuffleBtn.classList.toggle('on', shuffle);
  repeatBtn.textContent = 'Repeat: ' + repeat;
  sheetTitle.textContent = cur < 0 ? 'Nothing playing' : TRACKS[cur].title;
  sheetMeta.textContent  = cur < 0 ? '' : `${TRACKS[cur].bpm} BPM · ${TRACKS[cur].scale}`;
  sheetPlay.textContent  = playing ? 'Pause' : 'Play';
  queueList.innerHTML = queue.length
  ? queue.map(i => `<li>${TRACKS[i].title}</li>`).join('')
  : '<li>Queue is empty</li>';
  sheet.style.setProperty('--h', (cur * 67 + 200) % 360);
}
miniPlay.addEventListener('click', togglePlay);

async function togglePlay() {
  if (cur < 0) return play(0);

  if (playing) {
    clearInterval(timer);
    ctx.suspend();
    playing = false;
  } else {
    ctx.resume();
    playing = true;
    timer = setInterval(schedule, 25);
  }
  showMini();
}
function pickNext(auto) {
  if (auto && repeat === 'one') return cur;
  if (queue.length) return queue.shift();
  if (radio) return generateNew();

  radioBtn.addEventListener('click', () => {
    radio = !radio;
    radioBtn.classList.toggle('on', radio);
    if (radio && !playing) { activeList = 'all'; play(generateNew()); }
  });
  const L = listIndexes();
  if (!L.length) return -1;
  if (shuffle && L.length > 1) {
    let i;
    do { i = L[Math.floor(Math.random() * L.length)]; } while (i === cur);
    return i;
  }
  const nextPos = L.indexOf(cur) + 1;           // indexOf gives -1 if cur isn't in L
  if (nextPos >= L.length) return (auto && repeat === 'off') ? -1 : L[0];
  return L[nextPos];
}

function prev() {
  if (cur < 0) return;
  if (ctx.currentTime - startTime > 3) {
    return play(cur);
  }
  const L = listIndexes();
  if (!L.length) return;
  const pos = L.indexOf(cur);
  if (pos < 0) return play(cur);
  play(L[(pos - 1 + L.length) % L.length]);
}

function next(auto = false) {
  const i = pickNext(auto);

  if (i === -1) return stop();

  play(i);
}

function stop() {
  clearInterval(timer);

  if (bus) {
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  }

  playing = false;
  cur = -1;
  nextStep = 0;

  showMini();
  renderList();
}

prevBtn.addEventListener('click', prev);
nextBtn.addEventListener('click', () => next());
shuffleBtn.addEventListener('click', () => { shuffle = !shuffle; showMini(); });
repeatBtn.addEventListener('click', () => {
  repeat = { off: 'all', all: 'one', one: 'off' }[repeat];
  showMini();
});

miniTitle.addEventListener('click', () => { sheet.hidden = false; });
closeSheet.addEventListener('click', () => { sheet.hidden = true; });
sheetPlay.addEventListener('click', togglePlay);
document.addEventListener('keydown', e => { if (e.key === 'Escape') sheet.hidden = true; });
genBtn.addEventListener('click', () => {
  const i = generateNew();
  activeList = 'all';
  play(i);
});

const ROWS = 8;
function renderGrid() {
  let html = '';
  for (let d = ROWS - 1; d >= 0; d--) {          // top row = highest note
    for (let s = 0; s < 16; s++) {
      html += `<button data-s="${s}" data-d="${d}" class="${draft.lead[s] === d ? 'on' : ''}"></button>`;
    }
  }
  grid.innerHTML = html;
}
grid.addEventListener('click', e => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  const s = +b.dataset.s, d = +b.dataset.d;
  draft.lead[s] = draft.lead[s] === d ? null : d;   // tap again to clear
  renderGrid();
});
renderGrid();

function restartIfDraft() { if (cur === draftIndex && playing) play(cur); }
bpmIn.addEventListener('change', () => { 
  draft.bpm = +bpmIn.value; renderList(); restartIfDraft(); });
scaleIn.addEventListener('change', () => {
  draft.scale = scaleIn.value;
  restartIfDraft();
});
waveIn.addEventListener('change', () => {
  draft.wave = waveIn.value;
  restartIfDraft();
});
drumsIn.addEventListener('change', () => {
  draft.drums = drumsIn.value;
  restartIfDraft();
});

previewBtn.addEventListener('click', () => play(draftIndex));
copyBtn.addEventListener('click', async () => {
  const text = JSON.stringify(draft);
  out.textContent = text;
  try { await navigator.clipboard.writeText(text); copyBtn.textContent = 'Copied'; }
  catch (e) { copyBtn.textContent = 'Select the text below'; }   // clipboard can be blocked
});

let playlists = [];
try { playlists = JSON.parse(localStorage.getItem('playlists') || '[]'); }
catch (e) {}
const savePlaylists = () => { try { localStorage.setItem('playlists', JSON.stringify(playlists)); } catch (e) {} };
const titleOf = id => (TRACKS.find(t => t.id === id) || { title: '(missing)' }).title;
let activeList = 'all';

function renderPlaylists() {
  plBox.innerHTML = playlists.map(p => `
    <div class="pl">
      <strong>${escapeHTML(p.name)}</strong>
      <button data-plplay="${p.id}">Play</button>
      <button data-pldel="${p.id}">Delete</button>
      <ol>
        ${p.ids.map((id, n) =>
          `<li>${titleOf(id)} <button data-plrm="${p.id}" data-n="${n}">✕</button></li>`).join('')}
      </ol>
      <select id="sel-${p.id}">
        ${TRACKS.map(t => `<option value="${t.id}">${t.title}</option>`).join('')}
      </select>
      <button data-pladd="${p.id}">Add</button>
    </div>`).join('') || '<p>No playlists yet.</p>';
}

plCreate.addEventListener('click', () => {
  const name = plName.value.trim();
  if (!name) return;
  playlists.push({ id: 'pl' + Date.now(), name, ids: [] });
  plName.value = '';
  savePlaylists(); renderPlaylists();
});
renderPlaylists();

plBox.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.plplay) {
    const p = playlists.find(p => p.id === d.plplay);
    const first = p ? TRACKS.findIndex(t => t.id === p.ids[0]) : -1;
    if (first >= 0)  {activeList = p.id; play(first); }
    return;
  }
  if (d.pldel) {
    playlists = playlists.filter(p => p.id !== d.pldel);
    if (activeList === d.pldel) activeList = 'all';
  }
  if (d.plrm) {
    playlists.find(p => p.id === d.plrm).ids.splice(+d.n, 1);
  }
  if (d.pladd) {
    playlists.find(p => p.id === d.pladd).ids.push(document.getElementById('sel-' + d.pladd).value); 
  }
  savePlaylists(); renderPlaylists();
});

function listIndexes() {
  if (activeList === 'all') return TRACKS.map((_, i) => i);
  const p = playlists.find(p => p.id === activeList);
  return p ? p.ids.map(id => TRACKS.findIndex(t => t.id === id)).filter(i => i >= 0) : [];
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}