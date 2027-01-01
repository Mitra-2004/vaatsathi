import { isBoardable, lines, metroJourney, stations } from './network.mjs';
import { stationCoordinates } from './station-data.mjs';

export const p25 = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function clockMinute(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function clockLabel(minutes) {
  if (!Number.isFinite(minutes)) return '—';
  const day = Math.floor(minutes / 1440);
  const time = new Date((minutes % 1440) * 60000).toISOString().slice(11, 16);
  return day ? `${time} (+${day}d)` : time;
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const crowdWeights = { light: 20, moderate: 55, packed: 90 };
const feedWeights = { low: 20, medium: 55, high: 90 };
export const crowdLabel = score => score == null ? 'Unknown' : score < 40 ? 'Light' : score < 70 ? 'Moderate' : 'Packed';

export function crowdAt(station, minute, { reports = [], network, crowdStations, demo = false, bumps = {}, now = Date.now(), lead = 0 } = {}) {
  const upstream = network?.stations?.[station];
  const samples = reports.filter(report => report.station === station && Object.hasOwn(crowdWeights, report.level) &&
    now >= report.at && now - report.at <= 45 * 60000);
  const relevant = samples.filter(report => now - report.at + lead * 60000 <= 45 * 60000);
  if (!demo && upstream && now - upstream.at <= 10 * 60000 && now >= upstream.at) {
    if (lead === 0 && upstream.crowd != null) return { score: upstream.crowd, source: 'Operator feed', at: upstream.at, count: 1 };
    const target = now + lead * 60000;
    let forecast;
    let closest = 8 * 60000;
    for (const item of upstream.forecasts ?? []) {
      const distance = Math.abs(item.at - target);
      if (item.at <= now || distance > closest || (forecast && distance === closest)) continue;
      forecast = item;
      closest = distance;
    }
    if (lead > 0 && forecast) return { score: forecast.crowd, source: 'Operator forecast', at: upstream.at, count: 1 };
  }
  const crowdFeed = crowdStations?.[station];
  const at = Date.parse(crowdFeed?.observedAt);
  if (!demo && at <= now && now - at <= 10 * 60000) {
    if (lead === 0 && Object.hasOwn(feedWeights, crowdFeed.level)) {
      return { score: feedWeights[crowdFeed.level], source: crowdFeed.source, at, count: 1 };
    }
    const forecast = crowdFeed.forecast;
    const target = Date.parse(forecast?.at);
    if (lead > 0 && target > now && Math.abs(target - (now + lead * 60000)) <= 8 * 60000 &&
        Object.hasOwn(feedWeights, forecast?.level)) {
      return { score: feedWeights[forecast.level], source: forecast.sampleDays ? 'Historical estimate' : 'Crowd feed forecast',
        at, count: forecast.sampleDays ?? 1 };
    }
  }
  if (!demo && !relevant.length) return { score: null, source: 'Unavailable', at: null, count: 0 };
  const weights = relevant.map(report => 2 ** (-(now - report.at + lead * 60000) / (15 * 60000)));
  const weight = weights.reduce((sum, value) => sum + value, 0);
  const observed = relevant.reduce((sum, report, index) => sum + crowdWeights[report.level] * weights[index], 0);
  const local = minute % 1440;
  const peak = Math.max(0, 1 - Math.abs(local - 525) / 115, 1 - Math.abs(local - 1080) / 140);
  const variation = Array.from(station).reduce((sum, character) => sum + character.charCodeAt(0), 0) % 14;
  const synthetic = clamp(22 + peak * 54 + variation + (bumps[station] || 0), 0, 100);
  return {
    score: Math.round(demo ? (synthetic * 2 + observed) / (2 + weight) : observed / weight),
    source: demo ? 'Simulated' : lead ? 'Rider-based estimate'
      : relevant.every(report => report.status === 'local') ? 'On this device' : 'Rider reports',
    at: relevant.length ? Math.max(...relevant.map(report => report.at)) : null,
    count: relevant.length,
    confidence: demo ? null : Math.round(Math.min(.65, weight * .20) * 100)
  };
}

function corridorStops(leg) {
  const ids = lines[leg.line].stations.map(([id]) => id);
  const first = ids.indexOf(leg.from);
  const last = ids.indexOf(leg.to);
  const path = ids.slice(Math.min(first, last), Math.max(first, last) + 1);
  return last < first ? path.reverse() : path;
}

export function nearbyReroutes(from, to, conditions) {
  if (!stationCoordinates[from] || !stationCoordinates[to]) return [];
  const distance = (a, b) => {
    const [lat, lon] = stationCoordinates[a];
    const [otherLat, otherLon] = stationCoordinates[b];
    return 111 * Math.hypot(lat - otherLat, (lon - otherLon) * Math.cos(lat * Math.PI / 180));
  };
  const nearest = (from, target, incoming) => Object.keys(stationCoordinates)
    .filter(id => isBoardable(id) && id !== from && id !== target)
    .map(id => ({ id, distance: distance(from, id), legs: incoming ? metroJourney(id, target) : metroJourney(target, id) }))
    .filter(item => item.distance <= 12 && item.legs.length && item.legs.every(leg => conditions[leg.line]?.state !== 'suspended'))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 2)
    .map(item => ({ station: item.id, position: incoming ? 'before' : 'after',
      km: Math.round(item.distance * 10) / 10, legs: item.legs }));
  return [...nearest(from, to, true), ...nearest(to, from, false)];
}

export function planCommute(options) {
  const { from, to, nowMinute, deadline = null, budget = null, access = false, crowd = false,
    first = 0, last = 0, extraCost = 0, nextTrain = false, conditions = {}, crowdOptions = {} } = options;
  if (!Number.isFinite(nowMinute) || !isBoardable(from) || !isBoardable(to) || from === to) {
    return { plans: [], reason: 'Choose two different stations with boarding listed.' };
  }
  const legs = metroJourney(from, to).map(leg => ({ ...leg, stops: corridorStops(leg) }));
  const suspended = legs.find(leg => conditions[leg.line]?.state === 'suspended');
  if (suspended) return { plans: [], reason: 'A required corridor is suspended. Compare another mode or confirm service with station staff.', suspended: suspended.line, reroutes: nearbyReroutes(from, to, conditions) };
  const stops = legs.reduce((total, leg) => total + leg.stops.length - 1, 0);
  const fareEstimate = Math.min(35, 10 + 2 * stops) + extraCost;
  const headway = 10;
  const fits = ({ arrival, fare }) => (deadline == null || arrival <= deadline) && (budget == null || fare <= budget);
  const candidate = wait => {
    let time = nowMinute + first + 4 + wait;
    const segments = legs.map((leg, index) => {
      const departure = time + (index ? 6 : 0);
      const delay = conditions[leg.line]?.delay || 0;
      time = departure + 3 * (leg.stops.length - 1) + delay;
      const readings = leg.stops.filter(isBoardable).map((station, step) => crowdAt(station, departure + step * 3,
        { ...crowdOptions, lead: Math.max(0, departure + step * 3 - nowMinute) }))
        .filter(reading => reading.score != null);
      return { ...leg, departure, arrival: time, delay, score: readings.length
        ? Math.round(readings.reduce((sum, reading) => sum + reading.score, 0) / readings.length) : null };
    });
    const arrival = time + 3 + last;
    const readings = segments.flatMap(segment => segment.score == null ? [] : [segment.score]);
    return { wait, departure: nowMinute + wait, arrival, fare: fareEstimate, segments, access,
      score: readings.length ? Math.round(readings.reduce((sum, value) => sum + value, 0) / readings.length) : null };
  };
  const earliest = nextTrain ? headway : 0;
  const candidates = Array.from({ length: 7 }, (_, index) => candidate(earliest + index * headway));
  const fastest = candidates[0];
  const available = candidates.filter(fits);
  const pool = available.length ? available : candidates;
  const preferred = [
    ['Fastest', fastest, 'Earliest departure in this model.'],
    ['Lowest estimated cost', pool.reduce((best, item) => item.fare < best.fare ? item : best),
      'All modeled departures on this corridor combination use the same estimated metro fare.'],
    ['Less crowded', pool.filter(item => item.score != null).sort((a, b) => a.score - b.score || a.arrival - b.arrival)[0],
      'Lowest modeled crowd level among the evaluated departures.'],
    ['Just in time', deadline == null ? undefined : available.at(-1), 'Latest evaluated departure that still meets the deadline.']
  ];
  if (access) preferred.push(['Step-free check', fastest, 'Confirm lifts, gates and a step-free transfer with station staff before boarding.']);
  if (crowd) preferred.unshift(preferred.splice(2, 1)[0]);
  const grouped = new Map();
  for (const [name, plan, why] of preferred) {
    if (!plan) continue;
    const prior = grouped.get(plan.wait);
    if (prior) {
      prior.labels.push(name);
      if (!prior.explanations.includes(why)) prior.explanations.push(why);
    } else grouped.set(plan.wait, { ...plan, labels: [name], explanations: [why], meetsConstraints: fits(plan) });
  }
  return {
    plans: [...grouped.values()],
    deadlineMiss: deadline != null && fastest.arrival > deadline,
    budgetMiss: budget != null && fareEstimate > budget,
    reason: 'Travel times, departures and fares are planning estimates. Equal itineraries are grouped.'
  };
}

export function incidentRank(record, now = Date.now()) {
  const severity = { access: 20, hazard: 30, security: 45, medical: 60 };
  return clamp((severity[record.category] || 10) + Math.min(record.people ?? 1, 10) * 2 +
    (record.station === 'district-court' ? 8 : 0) +
    Math.max(0, 12 - Math.floor((now - record.at) / 300000)), 0, 100);
}

const tags = value => (value ?? '').toLowerCase().split(',').map(item => item.trim()).filter(Boolean);
export function matchRiders(profile, profiles) {
  return profiles.filter(item => item.id !== profile.id && item.station === profile.station && item.window === profile.window)
    .map(item => {
      const skills = [...new Set(tags(profile.tags).filter(tag => tags(item.tags).includes(tag)))];
      return { ...item, skills, rank: 2 + skills.length };
    }).sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title));
}

export function validStation(id) {
  return typeof id === 'string' && stations.has(id);
}

// Opt-in skill discovery is separate from commute matching; no contact information is exposed.
export function matchBuilders(profile, profiles) {
  const wanted = new Set(tags(profile.tags));
  if (!wanted.size) return [];
  return profiles.filter(item => item.id !== profile.id && item.kind === 'buddy' && item.consent === true)
    .map(item => {
      const offered = new Set(tags(item.tags));
      const skills = [...wanted].filter(tag => offered.has(tag));
      const rank = Math.round(100 * skills.length / new Set([...wanted, ...offered]).size);
      return { ...item, skills, rank };
    }).filter(item => item.skills.length).sort((a,b) => b.rank-a.rank || a.title.localeCompare(b.title));
}
