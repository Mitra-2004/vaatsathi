import assert from 'node:assert/strict';
import test from 'node:test';
import { readCrowd, readFeeder } from '../feeds.mjs';

const station = 'wakad';
const now = Date.parse('2027-01-02T10:00:00Z');
const timestamp = offset => new Date(now + offset).toISOString();
const crowd = { station, level: 'medium', source: 'Fixture', observedAt: timestamp(0) };
const feeder = { station, route: '42', source: 'Fixture', latitude: 18.6, longitude: 73.8, observedAt: timestamp(0) };

for (const [offset, accepted] of [[-600001, false], [-600000, true], [30000, true], [30001, false]]) {
  test(`crowd reading at ${offset} ms has expected visibility`, () => {
    const reading = readCrowd([{ ...crowd, observedAt: timestamp(offset) }], station, now);
    assert.equal(reading?.level ?? null, accepted ? 'medium' : null);
  });
}

for (const [offset, accepted] of [[0, false], [1, true], [3600000, true], [3600001, false]]) {
  test(`operator forecast at ${offset} ms has expected visibility`, () => {
    const forecast = { level: 'high', at: timestamp(offset) };
    const reading = readCrowd([{ ...crowd, forecast }], station, now);
    assert.deepEqual(reading.forecast, accepted ? forecast : null);
  });
}

for (const [offset, accepted] of [[-180001, false], [-180000, true], [30000, true], [30001, false]]) {
  test(`feeder reading at ${offset} ms has expected visibility`, () => {
    const reading = { ...feeder, observedAt: timestamp(offset) };
    assert.deepEqual(readFeeder([reading], station, now), accepted ? [{
      route: reading.route,
      source: reading.source,
      observedAt: reading.observedAt,
      latitude: reading.latitude,
      longitude: reading.longitude
    }] : []);
  });
}

test('feeder readings are sorted newest first and capped at six', () => {
  const records = Array.from({ length: 8 }, (_, index) => ({
    ...feeder, route: String(index), observedAt: timestamp(index)
  }));
  assert.deepEqual(readFeeder(records, station, now).map(record => record.route), ['7', '6', '5', '4', '3', '2']);
});

test('feeder readings omit internal fields and normalize route and source', () => {
  const result = readFeeder([{ ...feeder, route: ' 42 ', source: ' Fixture ', internal: 'hidden' }], station, now);
  assert.deepEqual(result, [{ route: '42', source: 'Fixture', observedAt: timestamp(0), latitude: 18.6, longitude: 73.8 }]);
});

test('the newest valid reading for the requested station supplies the crowd level', () => {
  const records = [
    { ...crowd, level: 'low', observedAt: timestamp(-1000) },
    { ...crowd, station: 'pcmc', level: 'high', observedAt: timestamp(1000) },
    { ...crowd, source: ' ', level: 'high', observedAt: timestamp(500) },
    crowd
  ];
  assert.equal(readCrowd(records, station, now).level, 'medium');
});
