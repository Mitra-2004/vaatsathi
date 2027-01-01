import { timingSafeEqual } from 'node:crypto';
import { stations } from './public/network.mjs';
import { crowdReportsEnabled, readCrowdReports, writeCrowdReport } from './crowd-reports.mjs';

export const recordKinds = ['crowd', 'incident', 'hazard', 'lost', 'found', 'buddy', 'event', 'feedback', 'report'];
const idPattern = /^[\w-]{16,90}$/;
const validId = value => typeof value === 'string' && idPattern.test(value);
const day = 86400000;
const lifetime = { crowd: 3600000, incident: 7 * day, hazard: 7 * day, buddy: day, report: 7 * day };
const text = (value, length) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, length) : '';
const incidentCategories = ['medical', 'security', 'hazard', 'access'];
const privateKinds = new Set(['incident', 'report']);
const maxRecords = 250;

export function sanitizeRecord(input, now = Date.now()) {
  if (!input || !validId(input.id) || !recordKinds.includes(input.kind) || !stations.has(input.station)) return null;
  const { kind, id, station } = input;
  const result = { id, kind, station, at: now, status: kind === 'crowd' ? 'visible' : 'pending' };
  if (kind === 'crowd') return ['light', 'moderate', 'packed'].includes(input.level) ? { ...result, level: input.level } : null;
  if (kind === 'report') return validId(input.target) ? { ...result, target: input.target } : null;
  result.title = text(input.title, 70);
  result.detail = text(input.detail, 220);
  if (!result.title || /https?:|www\.|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\d[\d .()-]{6,}\d/i.test(result.title + ' ' + result.detail)) return null;
  if (kind === 'buddy') {
    if (!['morning', 'midday', 'evening'].includes(input.window) || input.consent !== true) return null;
    result.window = input.window;
    result.tags = text(input.tags, 90);
    if (!/^[\p{L}\p{N}\s,+#.-]*$/u.test(result.tags)) return null;
  }
  if (kind === 'event') {
    if (typeof input.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return null;
    const date = Date.parse(input.date + 'T23:59:59+05:30');
    if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== input.date ||
        date < now || date > now + 90 * day) return null;
    result.date = input.date;
  }
  if (kind === 'incident') {
    if (!incidentCategories.includes(input.category)) return null;
    result.category = input.category;
    result.people = Number.isInteger(input.people) ? Math.max(1, Math.min(100, input.people)) : 1;
  }
  return result;
}

function configuration() {
  const token = process.env.VAATSATHI_COMMUNITY_REDIS_TOKEN;
  const admin = process.env.VAATSATHI_COMMUNITY_MODERATOR_KEY;
  const location = process.env.VAATSATHI_COMMUNITY_REDIS_URL;
  if (!token || !admin || admin.length < 24 || !location) return null;
  try {
    const url = new URL(location);
    return url.protocol === 'https:' && !url.username && !url.password ? { url, token, admin } : null;
  } catch { return null; }
}

export const communityEnabled = () => Boolean(configuration());
const keys = ['vaatsathi:v3:records', 'vaatsathi:v3:index'];
const match = (left, right) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

async function redis(config, ...command) {
  const response = await fetch(config.url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3500),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
    body: JSON.stringify(command)
  });
  if (!response.ok) throw Error('community store unavailable');
  const reply = await response.json();
  if (reply.error) throw Error('community store rejected the command');
  return reply.result;
}

const readScript = `
local ids = redis.call('ZREVRANGE', KEYS[2], 0, 249)
if #ids == 0 then return {} end
return redis.call('HMGET', KEYS[1], unpack(ids))
`;
const writeScript = `
local existing = redis.call('HGET', KEYS[1], ARGV[1])
if existing then
  local record = cjson.decode(existing)
  if record.owner == ARGV[4] then return 1 else return 0 end
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
redis.call('ZADD', KEYS[2], ARGV[3], ARGV[1])
local excess = redis.call('ZRANGE', KEYS[2], 0, -251)
if #excess > 0 then
  redis.call('HDEL', KEYS[1], unpack(excess))
  redis.call('ZREM', KEYS[2], unpack(excess))
end
redis.call('EXPIRE', KEYS[1], 2678400)
redis.call('EXPIRE', KEYS[2], 2678400)
return 1
`;
const updateScript = `
local old = redis.call('HGET', KEYS[1], ARGV[1])
if not old then return 0 end
local record = cjson.decode(old)
if ARGV[2] == 'delete' then
  if ARGV[3] ~= 'admin' and ARGV[4] ~= record.owner then return -1 end
  redis.call('HDEL', KEYS[1], ARGV[1])
  redis.call('ZREM', KEYS[2], ARGV[1])
else
  if ARGV[2] == 'visible' and (record.kind == 'incident' or record.kind == 'report') then return -1 end
  record.status = ARGV[2]
  redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(record))
end
return 1
`;

export async function readCommunity({ adminKey = '', owner = '' } = {}) {
  const config = configuration();
  if (!config) {
    return !adminKey && crowdReportsEnabled() ? readCrowdReports(owner) : { mode: 'local', records: [] };
  }
  const moderator = adminKey && match(config.admin, adminKey);
  if (adminKey && !moderator) return { error: 'forbidden', status: 403 };
  const now = Date.now();
  const rows = await redis(config, 'EVAL', readScript, 2, ...keys);
  const records = rows.filter(Boolean).slice(0, maxRecords).map(row => JSON.parse(row))
    .filter(row => now - row.at <= (lifetime[row.kind] || 30 * day))
    .filter(row => moderator || (owner && row.owner === owner) || (row.status === 'visible' && !privateKinds.has(row.kind)))
    .map(({ owner: storedOwner, ...row }) => ({ ...row, mine: Boolean(owner && storedOwner === owner) }));
  return { mode: 'shared', records };
}

export async function writeCommunity(input, { adminKey = '', owner = '' } = {}) {
  const config = configuration();
  if (!config) {
    if (!crowdReportsEnabled() || input?.kind !== 'crowd' || input.action) {
      return { error: 'localOnly', status: 503 };
    }
    const record = sanitizeRecord(input);
    if (!record || !validId(owner)) return { error: 'invalid', status: 400 };
    return writeCrowdReport(record, owner);
  }
  const moderator = adminKey && match(config.admin, adminKey);
  if (input.action === 'delete' || ['visible', 'resolved', 'hidden'].includes(input.action)) {
    if (!validId(input.id) || (!moderator && !(input.action === 'delete' && validId(owner))))
      return { error: 'forbidden', status: 403 };
    const result = await redis(config, 'EVAL', updateScript, 2, ...keys, input.id, input.action, moderator ? 'admin' : 'owner', owner);
    return result === 1 ? { ok: true } : { error: result === 0 ? 'notFound' : 'forbidden', status: result === 0 ? 404 : 403 };
  }
  const record = sanitizeRecord(input);
  if (!record || !validId(owner)) return { error: 'invalid', status: 400 };
  const result = await redis(config, 'EVAL', writeScript, 2, ...keys, record.id, JSON.stringify({ ...record, owner }), record.at, owner);
  return result ? { ok: true } : { error: 'conflict', status: 409 };
}
