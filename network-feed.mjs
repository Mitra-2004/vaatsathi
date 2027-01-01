import { isBoardable, lines, stations } from './public/network.mjs';

const minute = 60000;
const parseTimestamp = value => typeof value === 'string' ? Date.parse(value) : NaN;
const recent = (value, now, age) => {
  const time = parseTimestamp(value);
  return Number.isFinite(time) && time <= now && now - time <= age ? time : null;
};
const percentage = value => Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : null;
const info = value => typeof value === 'string' ? value.trim().slice(0, 100) : '';
const knownLine = line => typeof line === 'string' && Object.hasOwn(lines, line);
const arrivals = (values, now) => (Array.isArray(values) ? values : []).slice(0, 25)
  .map(item => ({ at: parseTimestamp(item?.at), destination: info(item?.destination), line: item?.line }))
  .filter(item => item.at >= now && item.at <= now + 120 * minute && item.destination && knownLine(item.line))
  .sort((a, b) => a.at - b.at);

export function normalizeNetwork(raw, now = Date.now()) {
  const at = recent(raw?.observedAt, now, 10 * minute);
  const output = { at, lines: {}, stations: {} };
  if (at == null) return output;
  for (const item of (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 12)) {
    if (!item || !knownLine(item.line) || !['normal', 'delayed', 'suspended'].includes(item.state)) continue;
    const delay = Number.isFinite(item.delayMinutes) && item.state === 'delayed' ? Math.max(0, Math.min(120, item.delayMinutes)) : 0;
    output.lines[item.line] = { state: item.state, delay, at };
  }
  for (const item of (Array.isArray(raw.stations) ? raw.stations : []).slice(0, 150)) {
    if (!item || !stations.has(item.station)) continue;
    const stamp = item.observedAt == null ? at : recent(item.observedAt, now, 10 * minute);
    if (stamp == null || (output.stations[item.station]?.at ?? -Infinity) > stamp) continue;
    const forecasts = (Array.isArray(item.forecasts) ? item.forecasts : []).slice(0, 16)
      .map(forecast => ({ at: parseTimestamp(forecast?.at), crowd: percentage(forecast?.crowd) }))
      .filter(forecast => forecast.at > now && forecast.at <= now + 120 * minute && forecast.crowd != null);
    const coaches = (Array.isArray(item.coaches) ? item.coaches : []).slice(0, 12)
      .map(coach => ({ label: info(coach?.label), crowd: percentage(coach?.crowd) }))
      .filter(coach => coach.label && coach.crowd != null);
    const exits = (Array.isArray(item.exits) ? item.exits : []).slice(0, 20)
      .map(exit => ({ name: info(exit?.name), landmark: info(exit?.landmark),
        stepFree: typeof exit?.stepFree === 'boolean' ? exit.stepFree : null,
        state: ['open', 'closed'].includes(exit?.state) ? exit.state : null }))
      .filter(exit => exit.name && exit.state);
    output.stations[item.station] = {
      at: stamp, crowd: percentage(item.crowd), coaches, forecasts, exits, departures: arrivals(item.departures, now),
      stepFree: typeof item.stepFree === 'boolean' ? item.stepFree : null,
      boarding: isBoardable(item.station)
    };
  }
  return output;
}

let cached;
let pending;
export async function getNetwork() {
  const location = process.env.VAATSATHI_NETWORK_FEED_URL;
  if (!location) return { configured: false, status: 'unconfigured' };
  if (cached && Date.now() < cached.until) return cached.value;
  if (pending) return pending;
  pending = (async () => {
    let value;
    try {
      const url = new URL(location);
      if (url.protocol !== 'https:' || url.username || url.password) throw Error('invalid feed URL');
      const token = process.env.VAATSATHI_NETWORK_FEED_TOKEN;
      const response = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        redirect: 'error', signal: AbortSignal.timeout(4000)
      });
      if (!response.ok) throw Error('feed unavailable');
      const length = Number(response.headers.get('content-length'));
      if (length > 500000) throw Error('feed too large');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      let body = '';
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 500000) {
          await reader.cancel();
          throw Error('feed too large');
        }
        body += decoder.decode(part.value, { stream: true });
      }
      body += decoder.decode();
      const network = normalizeNetwork(JSON.parse(body));
      value = { configured: true, status: network.at == null ? 'stale' : 'connected', ...network };
    } catch {
      value = { configured: true, status: 'unavailable' };
    }
    cached = { until: Date.now() + 15000, value };
    return value;
  })();
  try { return await pending; } finally { pending = null; }
}
