import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNetwork } from '../network-feed.mjs';
const now = Date.parse('2026-12-05T03:00:00Z');
const at = offset => new Date(now + offset).toISOString();
test('network snapshots reject future and expired observations', () => {
  for (const age of [1, -600001]) assert.equal(normalizeNetwork({observedAt: at(age)}, now).at, null);
  assert.equal(normalizeNetwork({observedAt: at(-600000)}, now).at, now-600000);
});
test('departures are sorted and bounded; valid zero occupancy is retained', () => {
  const departures = [-1, 120*60000+1, 300000, 0].map(offset => ({at: at(offset), line:'purple', destination:'PCMC'}));
  const output = normalizeNetwork({observedAt: at(0), stations:[{station:'pcmc', crowd:0, departures,
    exits:[{name:'North',state:'open',stepFree:false},{name:'Unknown',state:'unknown'}]}]}, now).stations.pcmc;
  assert.equal(output.crowd, 0);
  assert.deepEqual(output.departures.map(row => row.at), [now, now+300000]);
  assert.deepEqual(output.exits, [{name:'North',landmark:'',state:'open',stepFree:false}]);
});

test('older duplicate station readings cannot replace a newer snapshot', () => {
  const older = { station: 'pcmc', observedAt: at(-60000), crowd: 94 };
  const newer = { station: 'pcmc', observedAt: at(0), crowd: 33 };
  for (const stations of [[older, newer], [newer, older]]) {
    const result = normalizeNetwork({ observedAt: at(0), stations }, now);
    assert.equal(result.stations.pcmc.crowd, 33);
  }
});

test('operator lines and departures reject arrays in place of corridor IDs', () => {
  const result = normalizeNetwork({
    observedAt: at(0),
    lines: [{ line: ['purple'], state: 'suspended' }],
    stations: [{ station: 'pcmc', departures: [
      { line: ['purple'], destination: 'PCMC', at: at(0) },
      { line: 'purple', destination: 'PCMC', at: at(1) }
    ] }]
  }, now);
  assert.deepEqual(result.lines, {});
  assert.deepEqual(result.stations.pcmc.departures.map(({ line }) => line), ['purple']);
});
