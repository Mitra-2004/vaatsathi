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
