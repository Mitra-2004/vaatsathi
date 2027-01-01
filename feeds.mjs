import { stations } from './public/network.mjs';

// Each configured endpoint is an approved operator or aggregator feed. URLs
// and optional bearer credentials are read only from the server environment.
const occupancyLevels = new Set(['low', 'medium', 'high']);
const parseTimestamp = value => typeof value === 'string' ? Date.parse(value) : NaN;
const fresh = (value, now, maxAge) => {
  const timestamp = parseTimestamp(value);
  return Number.isFinite(timestamp) && timestamp >= now - maxAge && timestamp <= now + 30000;
};
const sourceName = value => typeof value === 'string' ? value.trim().slice(0, 100) : '';

// Estimate the next half hour from comparable, independently dated snapshots
// in the same feed and weekday/weekend group. This is an estimate of the
// reported category, never a prediction when the feed lacks observations.
const puneClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', weekday: 'short'
});
function localSlot(timestamp) {
  const p = Object.fromEntries(puneClock.formatToParts(timestamp).map(({ type, value }) => [type, value]));
  return { day: `${p.year}-${p.month}-${p.day}`, slot: Number(p.hour) * 2 + Math.floor(Number(p.minute) / 30), weekend: p.weekday === 'Sat' || p.weekday === 'Sun' };
}
function historicalForecast(records, live, station, now) {
  const future = now + 30 * 60000;
  const target = localSlot(future);
  const days = new Map();
  const source = sourceName(live.source);
  for (const item of records) {
    if (item?.station !== station || sourceName(item.source) !== source ||
        !occupancyLevels.has(item.level) || !fresh(item.observedAt, now, 42 * 86400000)) continue;
    const comparable = localSlot(Date.parse(item.observedAt));
    if (comparable.day === target.day || comparable.slot !== target.slot || comparable.weekend !== target.weekend) continue;
    const current = days.get(comparable.day);
    if (!current || Date.parse(item.observedAt) > Date.parse(current.observedAt)) days.set(comparable.day, item);
  }
  if (days.size < 5) return null;
  const ranked = [...days.values()].map(item => ['low', 'medium', 'high'].indexOf(item.level)).sort();
  return { level: ['low', 'medium', 'high'][ranked[Math.floor(ranked.length / 2)]], at: new Date(future).toISOString(), sampleDays: days.size };
}

export function readCrowd(records, station, now) {
  const candidates = records.filter(record => record?.station === station &&
    occupancyLevels.has(record.level) && sourceName(record.source) &&
    fresh(record.observedAt, now, 10 * 60000));
  candidates.sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
  const record = candidates[0];
  if (!record) return null;
  const forecastTime = parseTimestamp(record.forecast?.at);
  const forecast = occupancyLevels.has(record.forecast?.level) &&
    forecastTime > now && forecastTime <= now + 3600000
    ? { level: record.forecast.level, at: new Date(forecastTime).toISOString() } : historicalForecast(records, record, station, now);
  return { level: record.level, observedAt: record.observedAt, source: sourceName(record.source), forecast };
}

export function readFeeder(records, station, now) {
  return records.filter(record => record?.station === station &&
    typeof record.route === 'string' && record.route.trim() && sourceName(record.source) &&
    fresh(record.observedAt, now, 3 * 60000) && Number.isFinite(record.latitude) &&
    Number.isFinite(record.longitude) && Math.abs(record.latitude) <= 90 && Math.abs(record.longitude) <= 180)
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
    .slice(0, 6)
    .map(({ route, observedAt, source, latitude, longitude }) =>
      ({ route: route.trim().slice(0, 55), observedAt, source: sourceName(source), latitude, longitude }));
}

function configuredFeed(rawUrl, token) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    let cache;
    let loading;
    return async () => {
      if (cache && cache.until > Date.now()) return cache.records;
      if (!loading) loading = (async () => {
        let records = [];
        try {
          const response = await fetch(url, {
            redirect: 'error',
            headers: {
              Accept: 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            signal: AbortSignal.timeout(5500)
          });
          if (response.ok && response.body) {
            const chunks = [];
            let size = 0;
            for await (const chunk of response.body) {
              size += chunk.length;
              if (size > 1048576) throw Error('Feed size exceeded');
              chunks.push(chunk);
            }
            const payload = JSON.parse(Buffer.concat(chunks));
            if (Array.isArray(payload.records)) records = payload.records;
          }
        } catch {}
        cache = { records, until: Date.now() + 30000 };
        return records;
      })().finally(() => { loading = undefined; });
      return loading;
    };
  } catch {
    return null;
  }
}

const crowdFeed = configuredFeed(process.env.VAATSATHI_CROWD_FEED_URL, process.env.VAATSATHI_CROWD_FEED_TOKEN);
const feederFeed = configuredFeed(process.env.VAATSATHI_FEEDER_FEED_URL, process.env.VAATSATHI_FEEDER_FEED_TOKEN);

export async function mobilityFeeds(station) {
  const [crowd, feeder] = await Promise.all([crowdFeed?.() ?? [], feederFeed?.() ?? []]);
  const now = Date.now();
  return { station, configured: Boolean(crowdFeed || feederFeed), crowd: readCrowd(crowd, station, now), feeder: readFeeder(feeder, station, now) };
}

export async function crowdSnapshot() {
  if (!crowdFeed) return null;
  const records = await crowdFeed();
  const now = Date.now();
  const readings = {};
  for (const station of stations.keys()) {
    const reading = readCrowd(records, station, now);
    if (reading) readings[station] = reading;
  }
  return readings;
}
