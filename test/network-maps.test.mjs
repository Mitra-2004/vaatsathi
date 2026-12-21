import test from 'node:test';
import assert from 'node:assert/strict';
import { mapsDirections, mapsSearch } from '../public/network.mjs';

test('walking links encode Unicode and special characters', () => {
  const url = new URL(mapsDirections('पुणे & Exit 1', 'A+B Plaza', 'walking', ['Station Gate', 'Bus stop']));
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.searchParams.get('origin'), 'पुणे & Exit 1');
  assert.equal(url.searchParams.get('destination'), 'A+B Plaza');
  assert.equal(url.searchParams.get('travelmode'), 'walking');
  assert.equal(url.searchParams.get('waypoints'), 'Station Gate|Bus stop');
});
test('transit links do not include waypoints', () => {
  const url = new URL(mapsDirections('A','B','transit',['C']));
  assert.equal(url.searchParams.has('waypoints'), false);
  assert.equal(url.searchParams.get('api'), '1');
});
test('search links preserve local language queries', () => {
  const query = 'जवळचा बस स्टॉप';
  assert.equal(new URL(mapsSearch(query)).searchParams.get('query'), query);
});
