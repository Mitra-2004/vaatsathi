import assert from 'node:assert/strict';
import test from 'node:test';
import { crowdLabel, incidentRank, matchBuilders, matchRiders } from '../public/commute-core.mjs';

const now = Date.parse('2027-01-02T06:00:00Z');

test('incident rank drops at five-minute boundaries and stops decaying after an hour', () => {
  const incident = { category: 'hazard', station: 'wakad', people: 2, at: now };
  assert.equal(incidentRank(incident, now + 299999), 46);
  assert.equal(incidentRank(incident, now + 300000), 45);
  assert.equal(incidentRank(incident, now + 3600000), 34);
  assert.equal(incidentRank(incident, now + 7200000), 34);
});

test('incident rank caps the passenger contribution and prioritizes the interchange', () => {
  const incident = { category: 'medical', station: 'district-court', people: 10, at: now };
  assert.equal(incidentRank(incident, now), 100);
  assert.equal(incidentRank({ ...incident, people: 100 }, now), 100);
  assert.equal(incidentRank({ ...incident, station: 'wakad' }, now), 92);
});

test('crowd labels switch at the published score bands', () => {
  for (const [score, label] of [[null, 'Unknown'], [39, 'Light'], [40, 'Moderate'], [69, 'Moderate'], [70, 'Packed']]) {
    assert.equal(crowdLabel(score), label);
  }
});

test('rider matching deduplicates shared skills and orders equal ranks by title', () => {
  const owner = { id: 'owner', station: 'wakad', window: 'morning', tags: 'SQL, sql, design' };
  const candidates = [
    { ...owner, id: 'b', title: 'Beta', tags: 'SQL' },
    { ...owner, id: 'a', title: 'Alpha', tags: ' DESIGN ' },
    { ...owner, id: 'both', title: 'Both', tags: 'design,sql' },
    { ...owner, id: 'elsewhere', station: 'pcmc' }
  ];
  const matches = matchRiders(owner, candidates);
  assert.deepEqual(matches.map(({ id, rank }) => [id, rank]), [['both', 4], ['a', 3], ['b', 3]]);
  assert.deepEqual(matches[0].skills, ['sql', 'design']);
});

test('builder matching scores shared skills against the union of offered and requested skills', () => {
  const owner = { id: 'owner', tags: 'SQL, sql, design' };
  const peer = { id: 'peer', title: 'Peer', kind: 'buddy', consent: true, tags: 'sql, maps' };
  assert.deepEqual(matchBuilders(owner, [peer]).map(({ skills, rank }) => ({ skills, rank })), [
    { skills: ['sql'], rank: 33 }
  ]);
  assert.deepEqual(matchBuilders({ ...owner, tags: ' , ' }, [peer]), []);
  assert.deepEqual(matchBuilders(owner, [{ ...peer, kind: 'event' }]), []);
});
