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
