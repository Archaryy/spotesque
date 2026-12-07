const SUPABASE_URL = 'https://ldpcktrgyuhdmgckqxcw.supabase.co';   // your Project URL
const SUPABASE_KEY = 'sb_publishable_Xr6vAgGjAOBoDw6XjS3z3w_dgTVO7qg';             // your anon key
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let toastTimer;
function toast(msg) {
  notice.textContent = msg; notice.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { notice.hidden = true; }, 2600);
}
const hueOf = i => (i * 67 + 200) % 360;

const SCALES = { minor:[0,2,3,5,7,8,10], major:[0,2,4,5,7,9,11], pentatonic: [0, 3, 5, 7, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
const DRUMS = {
  chill: { kick:[0,10],      snare:[4,12], hat:[2,6,10,14] },
  four:  { kick:[0,4,8,12],  snare:[4,12], hat:[2,6,10,14] },
};
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const WORDS_A = ['Night', 'Paper', 'Neon', 'Slow', 'Golden', 'Static', 'Tidal', 'Velvet'];
const WORDS_B = ['Bus', 'Planes', 'Harbor', 'Garden', 'Signal', 'Market', 'Tram', 'Lantern'];
const WAVE_GAIN = {
  sine: 0.2,
  triangle: 0.2,
  square: 0.12,
  sawtooth: 0.10,
};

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
const saveSeeds = () => { persist(); };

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

const toB64 = obj => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');   // safe for URLs
};
const fromB64 = s => {
  const bin = atob(s.replaceAll('-', '+').replaceAll('_', '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
};
const hash = s => { let h = 0; for (const c of s) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
function cleanTrack(x) {
  if (!x || typeof x !== 'object') return null;
  const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  const steps = (a, n, lo, hi) => (Array.isArray(a) ? a.slice(0, n) : []).map(v => Math.round(num(v, lo, hi, 0)));
  const prog = steps(x.prog, 8, -7, 7);
  return {
    title: String(x.title || 'Shared track').slice(0, 40),
    bpm: num(x.bpm, 50, 180, 100),
    root: num(x.root, 36, 72, 57),
    scale: Object.hasOwn(SCALES, x.scale) ? x.scale : 'minor',
    wave: ['sine', 'triangle', 'square', 'sawtooth'].includes(x.wave) ? x.wave : 'triangle',
    drums: Object.hasOwn(DRUMS, x.drums) ? x.drums : 'chill',
    bars: Math.round(num(x.bars, 1, 16, 4)),
    prog: prog.length ? prog : [0],
    bass: steps(x.bass, 16, 0, 15),
    lead: Array.from({ length: 16 }, (_, s) => {
      const v = Array.isArray(x.lead) ? x.lead[s] : null;
      return Number.isInteger(v) ? Math.min(7, Math.max(0, v)) : null;
    }),
  };
}
function shareLink(t) {
  const base = location.origin + location.pathname;
  if (t.seed) return base + '#seed=' + t.seed;           // generated tracks need only the seed
  return base + '#track=' + toB64({
    title: t.title, bpm: t.bpm, root: t.root, scale: t.scale, wave: t.wave,
    bars: t.bars, drums: t.drums, prog: t.prog, bass: t.bass, lead: t.lead,
  });
}

function loadFromHash() {
  const m = location.hash.match(/^#(seed|track)=(.+)$/);
  if (!m) return;
  let added = false;
  try {
    if (m[1] === 'seed') {
      const seed = Number(m[2]);
      if (Number.isInteger(seed) && seed > 0 && seed < 1e9) {
        if (!seeds.includes(seed)) { seeds.push(seed); saveSeeds(); }   // keep it for next time
        addSeed(seed); added = true;
      }
    } else {
      const t = cleanTrack(fromB64(m[2]));
      if (t) {
        t.id = 'shared-' + hash(m[2]);                     // we make the id, never the link
        if (!TRACKS.some(x => x.id === t.id)) TRACKS.push(t);
        added = true;
      }
    }
  } catch (e) { /* a broken link is ignored */ }
  if (added) toast('Added a track from a link. Find it at the end of the list.');
}
window.addEventListener('hashchange', () => { loadFromHash(); renderList(); renderPlaylists(); });
loadFromHash();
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
    note(ctx.currentTime, midi, 0.4, type);
}

function note(when, midi, dur, type) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = midiToHz(midi);
  const volume = WAVE_GAIN[type] ?? 0.15;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(volume, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

  o.connect(g).connect(bus || ctx.destination);
  o.start(when);
  o.stop(when + dur + 0.05);
}

let cur = -1, startTime = 0, nextStep = 0, timer = null, playing = false;
const stepDur = t => 60 / t.bpm / 4;
const totalSteps = t => t.bars * 16;
const duration  = t => totalSteps(t) * stepDur(t);      // seconds
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

let recent = [];
try { recent = JSON.parse(localStorage.getItem('recent') || '[]'); } catch (e) {}

function remember(id) {
  recent = [id, ...recent.filter(x => x !== id)].slice(0, 8);     // newest first, no duplicates
  persist();
  renderRecent();
}
function renderRecent() {
  recentBox.innerHTML = recent.map(id => {
    const i = TRACKS.findIndex(t => t.id === id);
    return i < 0 ? '' : `<button data-recent="${i}">${escapeHTML(TRACKS[i].title)}</button>`;
  }).join('') || '<small>Nothing played yet.</small>';
}
recentBox.addEventListener('click', e => {
  const b = e.target.closest('[data-recent]');
  if (b) { activeList = 'all'; play(+b.dataset.recent); }
});
renderRecent();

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
  remember(t.id);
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
  g.fillStyle = 'rgba(255,255,255,.9)';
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
    miniBar.style.transform = 'scaleX(' + (el / d) + ')';
    const onDraft = cur === draftIndex && playing;
    if (playhead.hidden === onDraft) playhead.hidden = !onDraft;
    if (onDraft) playhead.style.setProperty('--step', Math.floor(el / stepDur(t)) % 16);
  }
  requestAnimationFrame(tick);
}
tick();

let liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem('liked') || '[]')); } catch (e) {}
const save = () => { persist(); };

let query = '', sortBy = 'added', onlyLiked = false;

function visibleIndexes() {
  let idx = TRACKS.map((_, i) => i);
  const q = query.trim().toLowerCase();
  if (q) idx = idx.filter(i => TRACKS[i].title.toLowerCase().includes(q));
  if (onlyLiked) idx = idx.filter(i => liked.has(TRACKS[i].id));
  if (sortBy === 'title') idx.sort((a, b) => TRACKS[a].title.localeCompare(TRACKS[b].title));
  if (sortBy === 'bpm')   idx.sort((a, b) => TRACKS[a].bpm - TRACKS[b].bpm);
  return idx;                                   // 'added' keeps the original order
}
function renderList() {
  const idx = visibleIndexes();
  listCount.textContent = idx.length;
  list.innerHTML = idx.map(i => {
    const t = TRACKS[i], isLiked = liked.has(t.id);
    return `
      <li data-play="${i}" class="${i === cur ? 'on' : ''}">
        <span class="cover" style="--h:${hueOf(i)}"><span class="eq"><i></i><i></i><i></i></span></span>
        <span class="info"><b>${escapeHTML(t.title)}</b><small>${t.bpm} BPM · ${escapeHTML(t.scale)}</small></span>
        <button class="icon" data-like="${escapeHTML(t.id)}" aria-pressed="${isLiked}" aria-label="${isLiked ? 'Unlike' : 'Like'} ${escapeHTML(t.title)}">
          <svg class="ic"><use href="#i-heart"/></svg>
        </button>
        <button class="icon" data-queue="${i}" aria-label="Add ${escapeHTML(t.title)} to queue">
          <svg class="ic"><use href="#i-plus"/></svg>
        </button>
      </li>`;
  }).join('') || `<li class="empty">${onlyLiked ? 'No liked tracks yet. Tap the heart on a track.' : 'No tracks match.'}</li>`;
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
      toast('Added "' + TRACKS[index].title + '" to queue');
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

const ICON_PLAY  = '<svg class="ic fill"><use href="#i-play"/></svg>';
const ICON_PAUSE = '<svg class="ic fill"><use href="#i-pause"/></svg>';
let shownCur = null;
function showMini() {
  const t = cur < 0 ? null : TRACKS[cur];
  miniTitle.textContent = t ? t.title : 'Pick a track';
  miniMeta.textContent  = t ? `${t.bpm} BPM · ${t.scale}` : 'Tap any track to start';
  for (const b of [miniPlay, sheetPlay]) {
    b.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  shuffleBtn.setAttribute('aria-pressed', shuffle);
  repeatBtn.dataset.mode = repeat;
  repeatBtn.setAttribute('aria-pressed', repeat !== 'off');
  repeatBtn.setAttribute('aria-label', 'Repeat ' + repeat);
  sheetTitle.textContent = t ? t.title : 'Nothing playing';
  sheetMeta.textContent  = t ? `${t.bpm} BPM · ${t.scale} · ${t.wave}` : '';
  queueCount.textContent = queue.length;
  queueList.innerHTML = queue.length
    ? queue.map(i => `<li>${escapeHTML(TRACKS[i].title)}</li>`).join('')
    : '<li>Queue is empty</li>';
  document.body.dataset.playing = playing;
  document.body.style.setProperty('--h', cur < 0 ? 20 : hueOf(cur));
  if (!t) {
    miniBar.style.transform = 'scaleX(0)'; seek.value = 0; seek.style.setProperty('--p', '0%');
    miniTime.textContent = '0:00 / 0:00';
  }
  if (shownCur !== cur) { shownCur = cur; shareMsg.textContent = ''; }
}
miniPlay.addEventListener('click', togglePlay);

async function togglePlay() {
  if (cur < 0) return play(0);

  if (playing) {
    clearInterval(timer);
    ctx.suspend();
    playing = false;
  } else {
    await ctx.resume();
    playing = true;
    timer = setInterval(schedule, 25);
  }
  showMini();
}
function pickNext(auto) {
  if (auto && repeat === 'one') return cur;
  if (queue.length) return queue.shift();
  if (radio) return generateNew();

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
searchIn.addEventListener('input', () => { query = searchIn.value; renderList(); });
sortIn.addEventListener('change', () => { sortBy = sortIn.value; renderList(); });
likedOnly.addEventListener('click', () => {
  onlyLiked = !onlyLiked;
  likedOnly.setAttribute('aria-pressed', onlyLiked);
  renderList();
});

radioBtn.addEventListener('click', () => {
  radio = !radio;
  radioBtn.setAttribute('aria-pressed', radio);
  if (radio && !playing) { activeList = 'all'; play(generateNew()); }
});
function setSheet(open) {
  sheet.hidden = !open;
  document.body.classList.toggle('sheet-open', open);
  (open ? closeSheet : miniOpen).focus();
}
miniOpen.addEventListener('click', () => setSheet(true));
closeSheet.addEventListener('click', () => setSheet(false));
sheetPlay.addEventListener('click', togglePlay);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) setSheet(false); });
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
  renderGrid();               // the scheduler reads draft.lead live, so no restart needed
});
renderGrid();

function restartIfDraft() { if (cur === draftIndex && playing) play(cur); }
function bpmUI() {
  bpmVal.textContent = bpmIn.value;
  bpmIn.style.setProperty('--p', (bpmIn.value - bpmIn.min) / (bpmIn.max - bpmIn.min) * 100 + '%');
}
bpmIn.addEventListener('input', bpmUI);                 // label follows the thumb
bpmIn.addEventListener('change', () => {                // tempo is applied on release (restart keeps timing clean)
  draft.bpm = +bpmIn.value; renderList(); restartIfDraft(); });
bpmIn.value = draft.bpm; bpmUI();
clearBtn.addEventListener('click', () => { draft.lead = Array(16).fill(null); renderGrid(); });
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
  setTimeout(() => { copyBtn.textContent = 'Copy JSON'; }, 1800);
});

let playlists = [];
try { playlists = JSON.parse(localStorage.getItem('playlists') || '[]'); }
catch (e) {}
const savePlaylists = () => { persist(); };
const titleOf = id => (TRACKS.find(t => t.id === id) || { title: '(missing)' }).title;
let activeList = 'all';

function renderPlaylists() {
  plBox.innerHTML = playlists.map(p => {
    const id = escapeHTML(p.id), n = p.ids.length;
    return `
    <div class="pl">
      <div class="pl-head">
        <strong>${escapeHTML(p.name)}</strong>
        <small>${n} track${n === 1 ? '' : 's'}</small>
        ${n ? `<button data-plplay="${id}">Play</button>` : ''}
        <button data-pldel="${id}">Delete</button>
      </div>
      ${n ? `<ol>${p.ids.map((tid, i) =>
        `<li><span>${escapeHTML(titleOf(tid))}</span><button data-plrm="${id}" data-n="${i}" aria-label="Remove from playlist">✕</button></li>`).join('')}</ol>`
        : '<p class="pl-empty">Empty. Pick a track below and press Add.</p>'}
      <div class="add">
        <select id="sel-${id}" aria-label="Track to add">
          ${TRACKS.map(t => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.title)}</option>`).join('')}
        </select>
        <button data-pladd="${id}">Add</button>
      </div>
    </div>`;
  }).join('') || '<p class="pl-empty">No playlists yet. Name one above and press Create.</p>';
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
    if (d.sure !== 'true') {                       // two taps to delete, no accidents
      b.dataset.sure = 'true'; b.textContent = 'Tap again to delete';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Delete'; } }, 3000);
      return;
    }
    playlists = playlists.filter(p => p.id !== d.pldel);
    if (activeList === d.pldel) activeList = 'all';
  }
  if (d.plrm) {
    playlists.find(p => p.id === d.plrm).ids.splice(+d.n, 1);
  }
  if (d.pladd) {
    playlists.find(p => p.id === d.pladd).ids.push(document.getElementById('sel-' + d.pladd).value);
    toast('Added to playlist');
  }
  savePlaylists(); renderPlaylists();
});

function listIndexes() {
  if (activeList === 'all') return visibleIndexes();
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
shareBtn.addEventListener('click', async () => {
  if (cur < 0) return;
  const url = shareLink(TRACKS[cur]);
  try {
    if (navigator.share) await navigator.share({ title: TRACKS[cur].title, url });   // phone share sheet
    else { await navigator.clipboard.writeText(url); shareMsg.textContent = 'Link copied'; }
  } catch (e) {
    if (e.name !== 'AbortError') shareMsg.textContent = url;      // cancelling the sheet is not an error
  }
});
plName.addEventListener('keydown', e => { if (e.key === 'Enter') plCreate.click(); });

function showTab(name) {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name));
  document.querySelectorAll('.tabpane').forEach(p => { p.hidden = p.id !== 'tab-' + name; });
  window.scrollTo(0, 0);
}
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) showTab(b.dataset.tab);
});

showMini();

// logging in and syncing library
syncBtn.addEventListener('click', () => authDlg.showModal());
sendLink.addEventListener('click', async () => {
  const email = emailIn.value.trim();
  if (!email) return;
  authMsg.textContent = 'Sending...';
  const { error } = await db.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: location.origin + location.pathname },
  });
  authMsg.textContent = error ? error.message : 'Check your email and tap the link.';
});

let user = null;

function updateSyncUI() {
  syncBtn.textContent = user ? 'Synced' : 'Sync';
  sendLink.hidden = !!user;
  emailIn.hidden = !!user;
  signOutBtn.hidden = !user;
  authMsg.textContent = user ? 'Signed in as ' + user.email : 'Enter your email and we send you a sign-in link.';
}

db.auth.onAuthStateChange((event, session) => {
  user = session ? session.user : null;
  updateSyncUI();
  if (user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setTimeout(pull, 0);
});

signOutBtn.addEventListener('click', () => db.auth.signOut());

// save library to database (cloud)
let syncTimer;
function persist() {
  try {
    localStorage.setItem('liked', JSON.stringify([...liked]));
    localStorage.setItem('seeds', JSON.stringify(seeds));
    localStorage.setItem('recent', JSON.stringify(recent));
    localStorage.setItem('playlists', JSON.stringify(playlists));
  } catch (e) {}
  clearTimeout(syncTimer);
  syncTimer = setTimeout(push, 1500);
}
// upload to cloud
async function push() {
  if (!user) return;                       // not signed in: nothing to send
  const data = { liked: [...liked], seeds, recent, playlists };
  const { error } = await db.from('user_data').upsert({
    user_id: user.id,
    data,
    updated_at: new Date().toISOString(),
  });
  if (error) toast('Sync failed: ' + error.message);
}
async function pull() {
  const { data: row, error } = await db.from('user_data')
    .select('data').eq('user_id', user.id).maybeSingle();
  if (error) return toast('Could not load: ' + error.message);
  if (!row) return push();      // brand new account: upload what this device has
  apply(row.data);
}
function apply(d) {
  const arr = v => Array.isArray(v) ? v : [];

  // 1. liked: combine both lists
  liked = new Set([...liked, ...arr(d.liked)]);

  // 2. seeds: combine, whole numbers only, rebuild the tracks
  seeds = [...new Set([...seeds, ...arr(d.seeds).filter(Number.isInteger)])];
  seeds.forEach(addSeed);

  // 3. playlists: cloud ones, plus local ones the cloud doesn't have
  const have = new Set(arr(d.playlists).map(p => p.id));
  playlists = [...arr(d.playlists), ...playlists.filter(p => !have.has(p.id))];

  // 4. recent: cloud first, then local, no duplicates, newest 8
  recent = [...new Set([...arr(d.recent), ...recent])].slice(0, 8);

  // 5. save locally (not persist), redraw, upload the merged result
  try {
    localStorage.setItem('liked', JSON.stringify([...liked]));
    localStorage.setItem('seeds', JSON.stringify(seeds));
    localStorage.setItem('recent', JSON.stringify(recent));
    localStorage.setItem('playlists', JSON.stringify(playlists));
  } catch (e) {}
  renderList(); renderRecent(); renderPlaylists();
  push();
}