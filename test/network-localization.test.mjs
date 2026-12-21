import test from 'node:test';
import assert from 'node:assert/strict';
import { lines, stations, stationName, lineName } from '../public/network.mjs';

test('every corridor has unique station IDs and all three translated labels', () => {
  for (const [id,line] of Object.entries(lines)) {
    const ids = line.stations.map(station => station[0]);
    assert.equal(new Set(ids).size, ids.length);
    for (const locale of ['en','mr','hi']) {
      assert.ok(lineName(id,locale).trim());
      for (const station of ids) assert.ok(stationName(station,locale).trim());
    }
  }
});
test('District Court is represented once in the shared station index', () => {
  assert.equal(Object.values(lines).filter(line => line.stations.some(s=>s[0]==='district-court')).length, 3);
  const unique = new Set(Object.values(lines).flatMap(line => line.stations.map(s => s[0])));
  assert.equal(stations.size,unique.size);
});
test('unknown locale falls back to English; unknown IDs are empty', () => {
  assert.equal(stationName('pcmc','fr'),stationName('pcmc','en'));
  assert.equal(lineName('blue','fr'),lineName('blue','en'));
  assert.equal(stationName('unknown','mr'),'');
  assert.equal(lineName('unknown','mr'),'');
});
