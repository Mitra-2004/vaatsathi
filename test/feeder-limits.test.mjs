import test from 'node:test';
import assert from 'node:assert/strict';
import { readFeeder } from '../feeds.mjs';
const now = Date.parse('2026-12-05T03:00:00Z');
const base = {station:'pcmc', source:'  Test source  ', latitude:90,longitude:-180};
test('feeder results return at most six newest valid observations', () => {
  const records = Array.from({length:9}, (_,i)=>({...base,route:' Bus '+i+' ',observedAt:new Date(now-i*1000).toISOString()})).reverse();
  records.push({...records[0],latitude:90.01}, {...records[0],longitude:-180.01}, {...records[0],route:' '});
  const results = readFeeder(records,'pcmc',now);
  assert.deepEqual(results.map(row=>row.route),['Bus 0','Bus 1','Bus 2','Bus 3','Bus 4','Bus 5']);
  assert.ok(results.every(row=>row.source==='Test source'));
});
