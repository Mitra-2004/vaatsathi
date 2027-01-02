import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeRecord } from '../community.mjs';

const now = Date.parse('2027-01-02T06:00:00Z');
const base = { id: 'fixture-record-123', station: 'wakad', kind: 'feedback', title: 'Station lighting' };

test('community titles and details normalize whitespace and enforce length limits', () => {
  const record = sanitizeRecord({ ...base, title: '  Station   lighting  ', detail: 'x'.repeat(240) }, now);
  assert.equal(record.title, 'Station lighting');
  assert.equal(record.detail.length, 220);
  assert.equal(sanitizeRecord({ ...base, title: '  ' }, now), null);
});

test('community events accept upcoming calendar dates and reject rollover dates', () => {
  const event = { ...base, kind: 'event' };
  assert.equal(sanitizeRecord({ ...event, date: '2027-02-28' }, now).date, '2027-02-28');
  for (const date of ['2027-02-29', '2027-2-28', '2027-01-01', '2027-05-01']) {
    assert.equal(sanitizeRecord({ ...event, date }, now), null, date);
  }
});

test('incident people counts clamp integers and default fractional input to one', () => {
  const incident = { ...base, kind: 'incident', category: 'access' };
  for (const [people, expected] of [[0, 1], [100, 100], [101, 100], [2.5, 1], [4, 4]]) {
    assert.equal(sanitizeRecord({ ...incident, people }, now).people, expected);
  }
});

test('buddy profiles accept multilingual skill tags with supported punctuation', () => {
  const buddy = { ...base, kind: 'buddy', window: 'morning', consent: true };
  assert.equal(sanitizeRecord({ ...buddy, tags: '  日本語, C++, Node.js  ' }, now).tags, '日本語, C++, Node.js');
  assert.equal(sanitizeRecord({ ...buddy, tags: 'design/illustration' }, now), null);
});

test('crowd submissions keep the reported level and derive status and time on the server', () => {
  assert.deepEqual(sanitizeRecord({ ...base, kind: 'crowd', level: 'packed', at: 0, status: 'pending' }, now), {
    id: base.id, kind: 'crowd', station: base.station, at: now, status: 'visible', level: 'packed'
  });
  assert.equal(sanitizeRecord({ ...base, kind: 'crowd', level: 'high' }, now), null);
});
