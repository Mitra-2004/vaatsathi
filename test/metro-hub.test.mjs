import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { clockLabel, clockMinute, crowdAt, incidentRank, matchBuilders, matchRiders, planCommute } from '../public/commute-core.mjs';
import { normalizeNetwork } from '../network-feed.mjs';
import { sanitizeRecord } from '../community.mjs';

const start = { from: 'pcmc', to: 'ramwadi', nowMinute: 510 };
const stamp = Date.parse('2026-12-05T03:00:00Z');

test('routing evaluates budget, last mile, delays, arrival deadlines and missed-train recovery', () => {
  const normal = planCommute({ ...start, deadline: 615, first: 7, last: 6, extraCost: 10 });
  assert.equal(normal.plans[0].segments.length, 2);
  assert.equal(normal.plans[0].arrival, 510 + 7 + 4 + 51 + 6 + 3 + 6);
  assert.equal(normal.plans[0].fare, 45);
  assert.ok(normal.plans.some(plan => plan.labels.includes('Just in time')));
  assert.ok(normal.plans.some(plan => plan.labels.includes('Lowest estimated cost')));
  const recovery = planCommute({ ...start, nextTrain: true, budget: 1, deadline: 520,
    conditions: { blue: { delay: 15 }, purple: { delay: 10 } } });
  assert.equal(recovery.plans[0].departure, 520);
  assert.ok(recovery.budgetMiss && recovery.deadlineMiss);
  assert.deepEqual(recovery.plans[0].segments.map(leg => leg.delay), [10, 15]);
  assert.equal(clockLabel(1450), '00:10 (+1d)');
  assert.equal(clockMinute('24:30'), null);
});

test('a suspended corridor yields alternative surface transfers over open rail corridors', () => {
  const conditions = { blue: { state: 'suspended' } };
  const reroute = planCommute({ ...start, conditions });
  assert.equal(reroute.suspended, 'blue');
  assert.equal(reroute.plans.length, 0);
  assert.ok(reroute.reroutes.length);
  assert.ok(reroute.reroutes.every(option => option.legs.every(leg => leg.line !== 'blue')));
});

test('crowd estimates age out, operator observations take precedence, and scenarios remain simulated', () => {
  const reports = [
    { station: 'pcmc', level: 'packed', at: stamp - 30 * 60000 },
    { station: 'pcmc', level: 'light', at: stamp }
  ];
  const current = crowdAt('pcmc', 510, { reports, now: stamp });
  assert.equal(current.source, 'Rider reports');
  assert.ok(current.score < 40);
  assert.equal(crowdAt('pcmc', 570, { reports, now: stamp, lead: 60 }).score, null);
  const network = { stations: { pcmc: { at: stamp, crowd: 88, forecasts: [{ at: stamp + 900000, crowd: 40 }] } } };
  assert.equal(crowdAt('pcmc', 510, { network, reports, now: stamp }).score, 88);
  assert.equal(crowdAt('pcmc', 525, { network, now: stamp, lead: 15 }).source, 'Operator forecast');
  assert.equal(crowdAt('pcmc', 525, { demo: true, network, now: stamp }).source, 'Simulated');
});

test('operator adapter skips stale records and validates departure, occupancy and access data', () => {
  const network = normalizeNetwork({ observedAt: new Date(stamp).toISOString(),
    lines: [{ line: 'purple', state: 'delayed', delayMinutes: 200 }, { line: 'fake', state: 'normal' }],
    stations: [{ station: 'pcmc', crowd: 77, stepFree: false,
      coaches: [{ label: '1', crowd: 34 }, { label: '2', crowd: 190 }],
      departures: [{ line: 'purple', destination: 'Swargate', at: new Date(stamp + 300000).toISOString() }] },
    { station: 'wakad', observedAt: new Date(stamp - 1000000).toISOString(), crowd: 30 }] }, stamp);
  assert.equal(network.lines.purple.delay, 120);
  assert.equal(network.lines.fake, undefined);
  assert.equal(network.stations.wakad, undefined);
  assert.equal(network.stations.pcmc.stepFree, false);
  assert.equal(network.stations.pcmc.coaches.length, 1);
  assert.equal(network.stations.pcmc.departures.length, 1);
  assert.equal(normalizeNetwork({ observedAt: 'invalid' }, stamp).at, null);
});

test('moderation rejects obvious personal data and requires consent for buddy matching', () => {
  const form = { id: '1234567890123456', station: 'pcmc', kind: 'buddy', title: 'Bluebird', window: 'morning', tags: 'Python, chess' };
  assert.equal(sanitizeRecord(form, stamp), null);
  assert.equal(sanitizeRecord({ ...form, consent: true, detail: 'Call 9876543210' }, stamp), null);
  const owner = sanitizeRecord({ ...form, consent: true }, stamp);
  assert.equal(owner.status, 'pending');
  const match = matchRiders(owner, [{ ...owner, id: 'peer', tags: 'chess, sql' }, { ...owner, id: 'later', window: 'evening' }]);
  assert.deepEqual(match[0].skills, ['chess']);
  assert.equal(match.length, 1);
  assert.ok(incidentRank({ category: 'medical', station: 'district-court', people: 3, at: stamp }, stamp) >
    incidentRank({ category: 'access', station: 'pcmc', people: 1, at: stamp }, stamp));
});

test('HTTP fallback serves the 3.0 hub, functional route explanation and empty shared data', async t => {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: '0', GEMINI_API_KEY: '', VAATSATHI_NETWORK_FEED_URL: '', VAATSATHI_CROWD_FEED_URL: '',
      VAATSATHI_COMMUNITY_REDIS_URL: '' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(() => child.kill());
  const [data] = await once(child.stdout, 'data');
  const base = 'http://127.0.0.1:' + data.toString().match(/port (\d+)/)[1];
  const get = path => fetch(base + path);
  assert.match(await (await get('/')).text(), /<title>VaatSarthi 3\.0/);
  assert.equal((await get('/metro-offline.js')).status, 200);
  assert.deepEqual(await (await get('/api/network')).json(), { configured: false, status: 'unconfigured' });
  assert.deepEqual(await (await get('/api/community')).json(), { mode: 'local', records: [] });
  const result = await fetch(base + '/api/route-explanation', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: 'mr', facts: { from: 'pcmc', to: 'ramwadi', departure: 480, arrival: 540, estimate: 35 } }) });
  assert.equal(result.status, 200);
  assert.match((await result.json()).text, /अंदाजे ₹35/);
});

test('builder discovery matches shared skills across stations and respects opt-in', () => {
  const profile = { id:'a', tags:'Python, SQL, python' };
  const peer = { id:'b', kind:'buddy', consent:true, title:'Peer', station:'ramwadi', tags:'sql, Python, chess' };
  const matches = matchBuilders(profile, [peer, {...peer,id:'c',consent:false}, {...peer,id:'d',tags:'music'}, {...peer,id:'a'}]);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].rank, 67);
  assert.deepEqual(matches[0].skills, ['python','sql']);
});
