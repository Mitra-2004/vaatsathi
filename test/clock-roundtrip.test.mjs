import test from 'node:test';
import assert from 'node:assert/strict';
import { clockLabel, clockMinute, crowdLabel } from '../public/commute-core.mjs';
test('minute-of-day labels round-trip and invalid strings do not parse', () => {
  for(let minute=0;minute<1440;minute++) assert.equal(clockMinute(clockLabel(minute)),minute);
  for(const value of ['7:00','12:60','24:00','-1:00','',null]) assert.equal(clockMinute(value),null);
  assert.equal(clockLabel(2880),'00:00 (+2d)');
  assert.equal(clockLabel(Infinity),'—');
});
test('crowd score thresholds have no gaps', () => {
  assert.deepEqual([null,0,39,40,69,70,100].map(crowdLabel),['Unknown','Light','Light','Moderate','Moderate','Packed','Packed']);
});
