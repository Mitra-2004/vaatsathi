import test from 'node:test';
import assert from 'node:assert/strict';
import { metroJourney, isBoardable } from '../public/network.mjs';

test('same corridor supports both directions', () => {
  assert.deepEqual(metroJourney('pcmc', 'swargate'), [{line:'purple',from:'pcmc',to:'swargate'}]);
  assert.deepEqual(metroJourney('swargate', 'pcmc'), [{line:'purple',from:'swargate',to:'pcmc'}]);
});
test('cross-corridor routes transfer at District Court', () => {
  assert.deepEqual(metroJourney('vanaz','maan'), [
    {line:'blue',from:'vanaz',to:'district-court'},
    {line:'pink',from:'district-court',to:'maan'}
  ]);
  assert.deepEqual(metroJourney('district-court','ramwadi'), [{line:'blue',from:'district-court',to:'ramwadi'}]);
});
test('unknown, unavailable and identical endpoints have no journey', () => {
  assert.equal(isBoardable('range-hill'), false);
  assert.equal(isBoardable('unknown'), false);
  assert.deepEqual(metroJourney('range-hill','pcmc'), []);
  assert.deepEqual(metroJourney('pcmc','unknown'), []);
  assert.deepEqual(metroJourney('pcmc','pcmc'), []);
});
