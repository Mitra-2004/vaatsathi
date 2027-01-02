import assert from 'node:assert/strict';
import test from 'node:test';
import { nearbyReroutes, validStation } from '../public/commute-core.mjs';
import { isBoardable } from '../public/network.mjs';
import { nearbyStation, stationCoordinates } from '../public/station-data.mjs';

test('station lookup accepts known station IDs and preserves identifier types', () => {
  assert.equal(validStation('wakad'), true);
  for (const id of ['Wakad', 'missing', ['wakad'], null, undefined]) {
    assert.equal(validStation(id), false);
  }
});

test('station matching returns an exact mapped station and rejects invalid GPS accuracy', () => {
  const [lat, lon] = stationCoordinates.wakad;
  assert.deepEqual(nearbyStation(lat, lon, 0), { id: 'wakad', meters: 0 });
  for (const accuracy of [-1, 141, Infinity, '20']) {
    assert.equal(nearbyStation(lat, lon, accuracy), null);
  }
  assert.equal(nearbyStation(0, 0, 10), null);
});
