import { strings } from '/strings.js';
import { activeMetroLine, initMobility, setMobilityLanguage } from '/mobility.mjs';

const byId = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const form = byId('ask-form');
const micButton = byId('record');
const submit = byId('submit');
const listen = byId('listen');
const result = byId('result');
const speechPlayer = byId('speech-preview');
const recordingPlayer = byId('recording-preview');
const icons = {
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3M8 12h8"/>',
  route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h8a3 3 0 1 0 0-6H9a3 3 0 1 1 0-6h8"/>',
  camera: '<path d="M4 7h4l2-2h4l2 2h4v13H4z"/><circle cx="12" cy="13" r="3.1"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6"/>',
  audio: '<path d="M4 10v4h4l4 4V6l-4 4zm12-1a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  train: '<rect x="5" y="3.5" width="14" height="15" rx="3"/><path d="M5 11h14m-7-7v7M9 19l-2 2m8-2 2 2M8 15h1m6 0h1"/>',
  spark: '<path d="M12 3a9 9 0 0 0 9 9 9 9 0 0 0-9 9 9 9 0 0 0-9-9 9 9 0 0 0 9-9Z"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6"/>',
  locate: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/>'
};
for (const icon of all('[data-icon]')) {
  icon.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[icon.dataset.icon]}</svg>`;
}

let locale = 'en';
try {
  const saved = localStorage.getItem('vaatsathi-language');
  if (Object.hasOwn(strings, saved)) locale = saved;
} catch {}
let mode = 'sign';
let statusKey = '';
let live;
let sample = false;
let picture;
let recording;
let position;
let recorder;
let recordTimer;
let pendingMic = false;
let pendingPhoto;
let resultData;
let request;
let soundRequest;
let soundUrl;
let soundPlaying = false;
let recordUrl;
let memorySound;
let nativeVoice;
const t = key => strings[locale][key] || strings.en[key] || strings[locale].invalid;

function status(key = '') {
  statusKey = key;
  byId('status').textContent = key ? t(key) : '';
}
function textKey(id, key) {
  const el = byId(id);
  el.dataset.t = key;
  el.textContent = t(key);
}
function setControls() {
  const last = mode === 'last';
  byId('routes-fields').hidden = !last;
  all('[data-mode]').forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === mode));
  textKey('panel-title', last ? 'lastHead' : 'signHead');
  textKey('panel-note', last ? 'lastSub' : 'signSub');
  textKey('question-label', last ? 'questionOptional' : 'question');
  byId('question').dataset.placeholder = last ? 'lastPlace' : 'signPlace';
  byId('question').placeholder = t(byId('question').dataset.placeholder);
  textKey('submit-label', last ? 'plan' : 'help');
}
function renderLanguage() {
  document.documentElement.lang = locale;
  for (const el of all('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of all('[data-placeholder]')) el.placeholder = t(el.dataset.placeholder);
  for (const el of all('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
  for (const el of all('[data-lang]')) el.setAttribute('aria-pressed', el.dataset.lang === locale);
  byId('photo-preview').alt = sample ? t('exampleAlt') : '';
  if (statusKey) status(statusKey);
}
function clearResult() {
  stopSpeaking();
  memorySound = undefined;
  result.hidden = true;
  resultData = undefined;
}
function dismissRequest() {
  request?.abort();
  request = undefined;
  submit.disabled = false;
  form.removeAttribute('aria-busy');
}
function modeChange(nextMode) {
  if (mode === nextMode) return;
  dismissRequest();
  clearResult();
  if (sample) {
    byId('question').value = '';
    sample = false;
    refreshAttachments();
  }
  mode = nextMode;
  status();
  setControls();
}
for (const button of all('[data-mode]')) button.addEventListener('click', () => modeChange(button.dataset.mode));
for (const button of all('[data-lang]')) button.addEventListener('click', () => {
  if (locale === button.dataset.lang) return;
  const wasSample = sample;
  dismissRequest();
  clearResult();
  locale = button.dataset.lang;
  try { localStorage.setItem('vaatsathi-language', locale); } catch {}
  renderLanguage();
  setMobilityLanguage(locale);
  if (wasSample) showSample(false);
  else if (statusKey === 'loading') status();
});

function refreshAttachments() {
  byId('attachments').hidden = !(picture || recording || sample);
  byId('photo-chip').hidden = !(picture || sample);
  byId('audio-chip').hidden = !recording;
  byId('photo-preview').src = sample ? '/practice-sign.png' :
    picture ? `data:${picture.mimeType};base64,${picture.data}` : '';
  byId('photo-preview').alt = sample ? t('exampleAlt') : '';
}
const photo = byId('photo');
document.querySelector('label[for=photo]').addEventListener('keydown', event => {
  if (['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    photo.click();
  }
});
async function preparePhoto(file) {
  if (file.size > 24 * 1024 * 1024) throw Error('tooLarge');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', .84).split(',')[1];
    return { data, mimeType: 'image/jpeg' };
  } finally {
    bitmap.close();
  }
}
photo.addEventListener('change', async () => {
  const [file] = photo.files;
  if (!file) return;
  if (sample) byId('question').value = '';
  sample = false;
  dismissRequest();
  clearResult();
  status();
  const preparation = preparePhoto(file);
  pendingPhoto = preparation;
  photo.value = '';
  try {
    const prepared = await preparation;
    if (pendingPhoto === preparation) picture = prepared;
  } catch (error) {
    if (pendingPhoto === preparation) status(error.message === 'tooLarge' ? 'tooLarge' : 'invalidMedia');
  } finally {
    if (pendingPhoto === preparation) {
      pendingPhoto = undefined;
      refreshAttachments();
    }
  }
});
byId('remove-photo').addEventListener('click', () => {
  pendingPhoto = undefined;
  if (sample) byId('question').value = '';
  sample = false;
  picture = undefined;
  clearResult();
  dismissRequest();
  refreshAttachments();
  photo.previousElementSibling?.focus();
});

function base64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
async function convertToWave(blob) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const audioContext = new Audio();
  try {
    const decoded = await audioContext.decodeAudioData(await blob.arrayBuffer());
    const sampleRate = 16000;
    const samples = Math.min(30 * sampleRate, Math.ceil(decoded.duration * sampleRate));
    const offline = new OfflineAudioContext(1, Math.max(samples, 1), sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    const floats = rendered.getChannelData(0);
    const bytes = new ArrayBuffer(44 + floats.length * 2);
    const view = new DataView(bytes);
    const label = (offset, str) => [...str].forEach((character, i) => view.setUint8(offset + i, character.charCodeAt(0)));
    label(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true);
    label(8, 'WAVE'); label(12, 'fmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, 2 * sampleRate, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    label(36, 'data'); view.setUint32(40, floats.length * 2, true);
    floats.forEach((float, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, float)) * 32767, true));
    return bytes;
  } finally {
    await audioContext.close();
  }
}
function removeRecording() {
  recording = undefined;
  recordingPlayer.removeAttribute('src');
  if (recordUrl) URL.revokeObjectURL(recordUrl);
  recordUrl = undefined;
  refreshAttachments();
}
byId('remove-audio').addEventListener('click', () => {
  dismissRequest();
  clearResult();
  removeRecording();
  micButton.focus();
});
micButton.addEventListener('click', async () => {
  if (recorder?.state === 'recording') {
    recorder.stop();
    return;
  }
  if (pendingMic) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return status('recordFailed');
  pendingMic = true;
  micButton.disabled = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (sample) byId('question').value = '';
    sample = false;
    dismissRequest();
    clearResult();
    refreshAttachments();
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
    recorder.addEventListener('stop', async () => {
      clearTimeout(recordTimer);
      stream.getTracks().forEach(track => track.stop());
      micButton.setAttribute('aria-pressed', 'false');
      textKey('record-label', 'voice');
      textKey('record-sub', 'voiceSub');
      micButton.disabled = true;
      pendingMic = true;
      status('processing');
      try {
        const bytes = await convertToWave(new Blob(chunks, { type: recorder.mimeType }));
        removeRecording();
        recording = { mimeType: 'audio/wav', data: base64(bytes) };
        recordUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
        recordingPlayer.src = recordUrl;
        refreshAttachments();
        status('recorded');
      } catch {
        status('recordFailed');
      } finally {
        pendingMic = false;
        micButton.disabled = false;
      }
    }, { once: true });
    recorder.start();
    micButton.setAttribute('aria-pressed', 'true');
    textKey('record-label', 'stop');
    textKey('record-sub', 'stopSub');
    status();
    recordTimer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 30000);
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    status('recordFailed');
  } finally {
    pendingMic = false;
    micButton.disabled = false;
  }
});

const gpsButton = byId('gps');
gpsButton.addEventListener('click', () => {
  if (!navigator.geolocation) return status('gpsFailed');
  status('gpsPending');
  gpsButton.disabled = true;
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    position = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy };
    byId('at-exit').checked = false;
    byId('at-exit-wrap').hidden = false;
    gpsButton.disabled = false;
    status(position.accuracy <= 40 ? 'gpsReady' : 'gpsWeak');
  }, () => {
    position = undefined;
    byId('at-exit-wrap').hidden = true;
    gpsButton.disabled = false;
    status('gpsFailed');
  }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 });
});

function directionsFallback(data) {
  const exact = data.atExit && data.position?.accuracy <= 40;
  const gpsOrigin = exact || (!data.station && Boolean(data.position));
  const origin = gpsOrigin ? `${data.position.latitude},${data.position.longitude}` :
    [data.station, data.exit, 'Pune'].filter(Boolean).join(', ');
  const destination = `${data.destination}, Pune`;
  const links = Object.fromEntries(Object.entries({ walk: 'walking', transit: 'transit', auto: 'driving' }).map(([kind, travelmode]) => {
    return [kind, 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', origin, destination, travelmode })];
  }));
  return {
    next: t(data.stepFree ? 'access' : exact ? 'open' : 'confirm'),
    detail: t(data.stepFree ? 'accessDetail' : gpsOrigin && !exact ? 'approx' : 'mapDetail'),
    preference: data.preference, links,
    fallback: true
  };
}

function routeCard(kind, href, estimate) {
  const link = document.createElement('a');
  link.className = 'route-option';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.href = href;
  link.textContent = t(kind);
  if (estimate && Number.isFinite(estimate.seconds)) {
    const info = document.createElement('small');
    const n = { maximumFractionDigits: 1 };
    const number = (value, unit) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', ...n }).format(value);
    const distance = estimate.meters < 1000 ? number(estimate.meters, 'meter') : number(estimate.meters / 1000, 'kilometer');
    info.textContent = `${t('estimate')} ${number(Math.ceil(estimate.seconds / 60), 'minute')} · ${distance}`;
    if (kind === 'transit' && estimate.stop) info.textContent += ` · ${t('via')} ${estimate.stop}${estimate.line ? ' · ' + estimate.line : ''}`;
    if (kind === 'auto') info.textContent += ` · ${t('autoDetail')}`;
    link.append(info);
  } else if (kind === 'auto') {
    const info = document.createElement('small');
    info.textContent = t('autoDetail');
    link.append(info);
  }
  return link;
}

function renderAnswer(data, focus = true) {
  stopSpeaking();
  memorySound = undefined;
  resultData = data;
  textKey('result-tag', data.sample ? 'demoTag' : data.fallback ? 'mapsTag' : 'next');
  byId('next').textContent = data.next || t('invalid');
  byId('detail').textContent = data.detail || '';
  byId('grounding').hidden = !data.text || !data.sources?.length;
  byId('ground-text').textContent = data.text || '';
  byId('sources').replaceChildren(...(data.sources || []).map(({ url, name }) => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const attribution = document.createElement('span');
    attribution.translate = false;
    attribution.textContent = 'Google Maps';
    link.append(name, ' · ', attribution);
    row.append(link);
    return row;
  }));
  const evidence = byId('evidence');
  const details = [['signText', data.signText], ['transcript', data.transcript]].filter(([, value]) => value);
  evidence.replaceChildren(...details.flatMap(([name, value]) => {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = t(name);
    description.textContent = value;
    return [term, description];
  }));
  evidence.hidden = details.length === 0;
  const options = byId('route-options');
  options.replaceChildren();
  options.hidden = !data.links;
  if (data.links) {
    if (Object.keys(data.routes || {}).length) {
      const attribution = document.createElement('small');
      attribution.translate = false;
      attribution.textContent = t('routeSource');
      options.append(attribution);
    }
    const kinds = [data.preference, ...['walk', 'transit', 'auto'].filter(kind => kind !== data.preference)];
    for (const kind of kinds) if (data.links[kind]) options.append(routeCard(kind, data.links[kind], data.routes?.[kind]));
  }
  result.hidden = false;
  if (focus) result.focus();
}
function showSample(focus = true) {
  modeChange('sign');
  dismissRequest();
  sample = true;
  picture = undefined;
  removeRecording();
  refreshAttachments();
  byId('question').value = t('sampleQuestion');
  status();
  renderAnswer({ next: t('sampleNext'), detail: t('sampleDetail'), signText: '← Lift / Exit B →', sample: true }, focus);
}
byId('example').addEventListener('click', () => {
  if (recorder?.state === 'recording' || pendingMic || pendingPhoto) return status('stopFirst');
  showSample();
});
byId('question').addEventListener('input', () => {
  if (!sample) return;
  sample = false;
  refreshAttachments();
  clearResult();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (recorder?.state === 'recording' || pendingMic || pendingPhoto) return status('stopFirst');
  if (sample) return showSample();
  const val = id => byId(id).value.trim();
  const data = { mode, locale, metroLine: activeMetroLine(), question: val('question'), image: picture, audio: recording };
  if (mode === 'last') Object.assign(data, {
    station: val('station'), exit: val('exit'), destination: val('destination'),
    preference: val('preference'), position, atExit: byId('at-exit').checked, stepFree: byId('step-free').checked
  });
  if (mode === 'sign' && !data.question && !data.image && !data.audio) return status('missing');
  if (mode === 'last' && (!data.destination || (!data.station && !data.position))) return status('missingRoute');
  clearResult();
  if (live === false) {
    status(mode === 'sign' ? 'demoOnly' : '');
    if (mode === 'last') renderAnswer(directionsFallback(data));
    return;
  }
  const controller = new AbortController();
  request = controller;
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  status('loading');
  try {
    const response = await fetch('/api/assist', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data), signal: controller.signal
    });
    const answer = await response.json();
    if (controller.signal.aborted) return;
    if (!response.ok) throw Error(answer.error);
    status();
    renderAnswer(answer);
  } catch (error) {
    if (controller.signal.aborted) return;
    status(strings.en[error.message] ? error.message : 'upstream');
    if (data.mode === 'last') renderAnswer(directionsFallback(data));
  } finally {
    if (request === controller) dismissRequest();
  }
});

function stopSpeaking() {
  soundRequest?.abort();
  soundRequest = undefined;
  speechPlayer.pause();
  speechPlayer.hidden = true;
  if (soundUrl) URL.revokeObjectURL(soundUrl);
  soundUrl = undefined;
  speechPlayer.removeAttribute('src');
  if (nativeVoice) window.speechSynthesis?.cancel();
  nativeVoice = undefined;
  soundPlaying = false;
  listen.disabled = false;
  textKey('listen-label', 'listen');
}
function browserSpeak(phrase) {
  const voice = window.speechSynthesis?.getVoices().find(item => item.lang.toLowerCase().startsWith(locale));
  if (!voice) return status('speechFailed');
  const utterance = new SpeechSynthesisUtterance(phrase);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = .88;
  nativeVoice = utterance;
  utterance.onend = () => { if (nativeVoice === utterance) stopSpeaking(); };
  utterance.onerror = () => { if (nativeVoice === utterance) { stopSpeaking(); status('speechFailed'); } };
  window.speechSynthesis.speak(utterance);
  soundPlaying = true;
  textKey('listen-label', 'pause');
}
async function playSound(blob) {
  soundUrl = URL.createObjectURL(blob);
  speechPlayer.src = soundUrl;
  speechPlayer.hidden = false;
  soundPlaying = true;
  textKey('listen-label', 'pause');
  try { await speechPlayer.play(); } catch { speechPlayer.focus(); }
}
speechPlayer.addEventListener('ended', stopSpeaking);
listen.addEventListener('click', async () => {
  if (!resultData?.next) return;
  if (soundPlaying) return stopSpeaking();
  status();
  const phrase = resultData.next;
  if (live === false) return browserSpeak(phrase);
  if (memorySound) return playSound(memorySound);
  const controller = new AbortController();
  soundRequest = controller;
  listen.disabled = true;
  status('speechPending');
  try {
    const response = await fetch('/api/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: phrase }), signal: controller.signal
    });
    if (!response.ok) throw Error();
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    memorySound = blob;
    status();
    await playSound(blob);
  } catch {
    if (!controller.signal.aborted) {
      status();
      browserSpeak(phrase);
    }
  } finally {
    if (soundRequest === controller) {
      soundRequest = undefined;
      listen.disabled = false;
    }
  }
});

renderLanguage();
setControls();
initMobility(locale);
fetch('/api/status', { signal: AbortSignal.timeout(5000) })
  .then(response => response.ok ? response.json() : Promise.reject())
  .then(config => { live = config.live; })
  .catch(() => { live = false; })
  .finally(() => { byId('demo-note').hidden = live !== false; });

function initMetroMotion() {
  const canvas = byId('metro-motion');
  const toggle = byId('metro-motion-toggle');
  const context = canvas.getContext('2d');
  if (!context) return;

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const tracks = [
    { tilt: -0.34, radius: 1.00, color: [173, 117, 255], speed: 0.58 },
    { tilt: 0.35, radius: 0.87, color: [50, 201, 255], speed: -0.71 },
    { tilt: -0.75, radius: 0.72, color: [255, 71, 152], speed: 0.95 }
  ];
  let width = 0;
  let height = 0;
  let frame = 0;
  let elapsed = 0;
  let previous = 0;
  let visible = false;
  let paused = false;
  const turn = Math.PI * 2;

  function draw() {
    if (!width || !height) return;
    const light = document.documentElement.dataset.theme === 'light';
    const compact = width < 650;
    const centerX = width * (compact ? 0.51 : 0.75);
    const centerY = height * (compact ? 0.77 : 0.52);
    const radius = Math.min(width * (compact ? 0.56 : 0.32), height * 0.65);
    const ink = (color, opacity) => 'rgba(' + color.join(',') + ',' + opacity + ')';
    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(centerX, centerY);

    const halo = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    halo.addColorStop(0, ink(light ? [114, 78, 191] : [175, 64, 219], light ? 0.17 : 0.37));
    halo.addColorStop(1, 'transparent');
    context.fillStyle = halo;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);

    // Draw a receding rail bed underneath the three orbital lines.
    context.strokeStyle = light ? '#7153a927' : '#a89add32';
    context.lineWidth = 1;
    context.beginPath();
    for (let column = -6; column <= 6; column++) {
      context.moveTo(column * radius * 0.07, radius * 0.16);
      context.lineTo(column * radius * 0.22, radius * 0.94);
    }
    for (let row = 0; row < 7; row++) {
      const depth = ((row + elapsed * 0.8) % 7) / 7;
      const distance = depth ** 2;
      const edge = radius * (0.42 + distance * 0.9);
      const y = radius * (0.16 + distance * 0.78);
      context.moveTo(-edge, y);
      context.lineTo(edge, y);
    }
    context.stroke();

    for (const [index, track] of tracks.entries()) {
      const x = radius * track.radius;
      const y = x * 0.39;
      context.save();
      context.rotate(track.tilt);
      for (const offset of [-2.5, 2.5]) {
        context.beginPath();
        context.ellipse(0, 0, x + offset, y + offset, 0, 0, turn);
        context.strokeStyle = ink(track.color, light ? 0.48 : 0.61);
        context.stroke();
      }

      for (let stop = 0; stop < 6; stop++) {
        const station = stop * turn / 6 + index * 0.3;
        context.beginPath();
        context.arc(x * Math.cos(station), y * Math.sin(station), 3.2, 0, turn);
        context.fillStyle = light ? '#fff7fb' : '#21142e';
        context.strokeStyle = ink(track.color, 0.92);
        context.fill();
        context.stroke();
      }

      // The carriage follows the tangent of its line. Each route uses a different speed.
      const angle = elapsed * track.speed + index * 2.2;
      const trainLength = Math.max(24, x * 0.20);
      context.translate(x * Math.cos(angle), y * Math.sin(angle));
      context.rotate(Math.atan2(y * Math.cos(angle) * track.speed, -x * Math.sin(angle) * track.speed));
      context.fillStyle = ink(track.color, 0.95);
      context.shadowBlur = light ? 7 : 16;
      context.shadowColor = ink(track.color, 0.9);
      context.beginPath();
      context.roundRect(-trainLength / 2, -4, trainLength, 8, [2, 5, 5, 2]);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#141329';
      for (let window = 0; window < 4; window++) {
        context.fillRect(-trainLength * 0.36 + window * trainLength * 0.17, -1.6, trainLength * 0.11, 3.2);
      }
      context.fillStyle = '#fff';
      context.fillRect(trainLength * 0.38, -1.6, 2, 3.2);
      context.restore();
    }
    context.restore();
  }

  function tick(time) {
    const delta = previous ? (time - previous) / 1000 : 0;
    elapsed += Math.min(delta, 0.05);
    previous = time;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function updateMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    draw();
    if (visible && !paused && !document.hidden && !motionPreference.matches) {
      frame = requestAnimationFrame(tick);
    }
  }

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateMotion();
  }).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });

  function syncPreference() {
    toggle.hidden = motionPreference.matches;
    updateMotion();
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.title = paused ? 'Play background animation' : 'Pause background animation';
    toggle.firstElementChild.textContent = paused ? '▶' : 'Ⅱ';
    updateMotion();
  });
  toggle.title = 'Pause background animation';
  document.addEventListener('visibilitychange', updateMotion);
  motionPreference.addEventListener('change', syncPreference);
  syncPreference();
}

initMetroMotion();
