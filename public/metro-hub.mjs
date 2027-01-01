import { isBoardable, lines, lineName, mapsDirections, mapsSearch, stationName, stations } from './network.mjs';
import { stationBusStops, stationCoordinates } from './station-data.mjs';
import { clockLabel, clockMinute, crowdAt, crowdLabel, incidentRank, matchBuilders, matchRiders, p25, planCommute } from './commute-core.mjs';

const element = id => document.getElementById('v3-' + id);
const root = document.getElementById('metro-hub');
const route = element('route');
const formField = key => route.elements.namedItem(key);
const recordKey = 'vaatsathi3-records';
const hiddenKey = 'vaatsathi3-hidden';
const tripKey = 'vaatsathi3-trip';
const lineColors = { blue: '#78ddff', purple: '#c5a5ff', pink: '#ff83b6' };
const kindLabels = { lost: 'Lost item', found: 'Found item', buddy: 'Travel buddy', event: 'Station event',
  feedback: 'Station feedback', report: 'Moderation report', incident: 'Incident', hazard: 'Street hazard' };
const demo = { enabled: false, time: null, lines: {}, bumps: {}, reports: [] };
let network = { status: 'unconfigured' };
let shared = { mode: 'local', records: [] };
let admin = { key: '', records: [] };
let local = read(recordKey, []);
let hidden = new Set(read(hiddenKey, []));
let activePlans = [];
let activeRoute;
let missed = false;
let activeFetch = 0;
let refreshSerial = 0;
let announceTimer;

const lang = () => document.documentElement.lang || 'en';
const name = id => stationName(id, lang()) || id;
const id = () => crypto.randomUUID();
const nowMinute = () => demo.time ?? clockMinute(p25.format(new Date()));
const now = () => Date.now();

function read(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(fallback) && !Array.isArray(stored)) return fallback;
    if (typeof fallback === 'string' && typeof stored !== 'string') return fallback;
    return stored ?? fallback;
  } catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

const owner = read('vaatsathi3-owner', '') || id();
save('vaatsathi3-owner', owner);

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function button(label, action) {
  const result = node('button', label);
  result.type = 'button';
  result.addEventListener('click', action);
  return result;
}

function link(text, href) {
  const result = node('a', text);
  result.href = href;
  result.target = '_blank';
  result.rel = 'noopener';
  return result;
}

function card(title, badge) {
  const result = node('article', '', 'v3-card');
  result.append(node('h4', title));
  if (badge) result.append(node('span', badge, 'v3-chip'));
  return result;
}

function notice(message) {
  const alert = element('alert');
  clearTimeout(announceTimer);
  alert.hidden = false;
  alert.textContent = message;
  announceTimer = setTimeout(() => { alert.hidden = true; }, 6500);
}

function timeText(at) {
  return at == null ? 'Time unavailable' : p25.format(new Date(at)) + ' IST';
}

const crowdSharingAvailable = () => shared.mode === 'shared' || shared.mode === 'crowd';
const sharedHeaders = key => ({ 'X-VaatSathi-Owner': owner, ...(key ? { Authorization: 'Bearer ' + key } : {}) });

async function request(url, opts = {}) {
  const response = await fetch(url, { ...opts, signal: AbortSignal.timeout(6500) });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Unavailable');
  return data;
}

function selectOptions() {
  for (const select of root.querySelectorAll('[data-v3-station]')) {
    const current = select.value;
    const choices = [...stations.keys()]
      .filter(station => !select.hasAttribute('data-boardable') || isBoardable(station))
      .map(station => new Option(name(station), station));
    select.replaceChildren(...choices);
    if (choices.some(option => option.value === current)) select.value = current;
  }
}

function sharedRows() {
  return shared.records.filter(record => !hidden.has(record.id));
}

function civicRows() {
  if (demo.enabled) return demo.reports;
  const records = new Map(sharedRows().map(record => [record.id, record]));
  for (const record of local.filter(row => !row.synced && !hidden.has(row.id))) records.set(record.id, record);
  return [...records.values()];
}

function actualNetwork() {
  return network.at != null && now() - network.at <= 10 * 60000 ? network : null;
}

function crowdOptions() {
  return { now: now(), demo: demo.enabled, bumps: demo.bumps, network: actualNetwork(),
    crowdStations: network.crowdStations, reports: civicRows().filter(record => record.kind === 'crowd' &&
      (record.status === 'local' || record.status === 'visible')) };
}

function readCrowd(station, lead = 0) {
  return crowdAt(station, nowMinute() + lead, { ...crowdOptions(), lead });
}

function crowdTint(score) {
  return score == null ? 'unknown' : crowdLabel(score).toLowerCase();
}

function selectedStation() {
  return element('station').value;
}

function setStation(station) {
  if (!stations.has(station)) return;
  element('station').value = station;
  renderNetwork();
}

function renderMap() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 660 370');
  svg.setAttribute('aria-hidden', 'true');
  const chart = ([latitude, longitude]) => [25 + (longitude - 73.683) * 2670, 344 - (latitude - 18.492) * 2300];
  for (const [line, details] of Object.entries(lines)) {
    const points = details.stations.map(([station]) => stationCoordinates[station]).filter(Boolean);
    const poly = document.createElementNS(ns, 'polyline');
    Object.entries({ points: points.map(point => chart(point).join(',')).join(' '), fill: 'none',
      stroke: lineColors[line], 'stroke-width': '4', 'stroke-linecap': 'round' }).forEach(([k, v]) => poly.setAttribute(k, v));
    svg.append(poly);
  }
  for (const [station, coords] of Object.entries(stationCoordinates)) {
    const [cx, cy] = chart(coords);
    const dot = document.createElementNS(ns, 'circle');
    const reading = readCrowd(station);
    const hazard = civicRows().some(record => record.kind === 'hazard' && record.station === station && record.status !== 'resolved');
    Object.entries({ cx, cy, r: station === selectedStation() ? 8 : hazard ? 6 : 4.5,
      fill: hazard ? '#ffb05c' : ({ light: '#8cdeb3', moderate: '#ffd179', packed: '#ff8798' }[crowdTint(reading.score)] || '#292538'),
      stroke: '#f4f0fb', 'stroke-width': 1.5 }).forEach(([k, v]) => dot.setAttribute(k, v));
    const title = document.createElementNS(ns, 'title');
    title.textContent = name(station) + (hazard ? ' · Community hazard report' : ' · ' + crowdLabel(reading.score));
    dot.append(title);
    dot.addEventListener('click', () => setStation(station));
    svg.append(dot);
  }
  element('map').replaceChildren(svg);
}

function renderNetwork() {
  const mode = demo.enabled ? 'SIMULATED · ' + clockLabel(nowMinute()) + ' Pune time'
    : actualNetwork() ? 'OPERATOR FEED · Last update ' + timeText(network.at) : 'No current operator feed. Station reference data is available.';
  element('network-state').textContent = mode;
  const conditions = demo.enabled ? demo.lines : actualNetwork()?.lines || {};
  element('lines').replaceChildren(...Object.keys(lines).map(line => {
    const data = conditions[line];
    const bus = line === 'pink' ? 'Confirm service and opening status before departure.' : 'Check station displays before boarding.';
    const result = card(lineName(line, lang()), demo.enabled ? 'Simulated' : data ? 'Operator feed' : 'Status unavailable');
    result.style.borderTopColor = lineColors[line];
    result.append(node('p', data ? data.state === 'delayed' ? 'Delayed by ' + data.delay + ' min' : data.state : bus));
    return result;
  }));
  renderMap();
  const station = selectedStation();
  const data = demo.enabled ? null : actualNetwork()?.stations?.[station];
  const reading = readCrowd(station);
  const info = element('station-info');
  info.replaceChildren(node('h4', name(station)), node('p', isBoardable(station) ? 'Corridor board lists boarding. Confirm current service.' :
    'Check opening with the operator before planning to board here.'));
  const parts = [crowdLabel(reading.score), reading.source];
  if (reading.confidence != null) parts.push('confidence ' + reading.confidence + '%');
  if (reading.at != null) parts.push('updated ' + timeText(reading.at));
  info.append(node('p', parts.join(' · ')));
  info.append(node('p', data?.stepFree === true ? 'Operator reports step-free access. Confirm the exit and lift at the station.'
    : data?.stepFree === false ? 'Operator reports a step-free restriction. Ask station staff before travel.'
    : 'Lift and step-free status, exit numbers and parking need station confirmation.'));
  if (data?.exits?.length) {
    const choices = node('ul');
    const exits = [...data.exits].sort((a, b) => Number(b.state === 'open') - Number(a.state === 'open') ||
      Number(b.stepFree === true) - Number(a.stepFree === true));
    for (const exit of exits) choices.append(node('li', exit.name + ' · ' + exit.state +
      (exit.landmark ? ' · ' + exit.landmark : '') + (exit.stepFree === true ? ' · step-free reported' : '')));
    info.append(node('p', 'Operator feed exits · ' + timeText(data.at)), choices);
  }
  info.append(link('Find station exits and parking on Maps', mapsSearch(name(station) + ' Pune Metro exits parking')));
  const departures = data?.departures?.filter(item => item.at >= now()) || [];
  if (departures.length) {
    const list = node('ul');
    for (const item of departures.slice(0, 5)) list.append(node('li', timeText(item.at) + ' · ' + lineName(item.line, lang()) + ' toward ' + item.destination));
    info.append(node('p', 'Operator feed departures'), list);
  } else if (demo.enabled) {
    info.append(node('p', 'Simulated departures · ' + [3, 13, 23].map(offset => clockLabel(nowMinute() + offset)).join(' / ')));
  } else info.append(node('p', 'Departures unavailable. Check the station display.'));
  const coaches = data?.coaches || [];
  info.append(node('p', coaches.length ? 'Coach occupancy · operator estimates: ' + coaches.map(item => item.label + ' ' + item.crowd + '%').join(' · ')
    : demo.enabled && reading.score != null ? 'Simulated coach occupancy · ' + [-12, 8, 0].map((delta, i) =>
      'Coach ' + (i + 1) + ' ' + Math.min(100, Math.max(0, reading.score + delta)) + '%').join(' · ')
      : 'Coach occupancy unavailable.'));
  const stops = stationBusStops[station] || [];
  if (stops.length) {
    const list = node('ul');
    for (const [stop, distance, , , routes] of stops) list.append(node('li', stop + ' · ' + distance + ' m straight line · ' + routes.join(', ')));
    info.append(node('p', 'Nearby PMPML stops · scheduled route snapshot'), list);
  }
  const lead = Number(element('band').value);
  const line = element('heat-line').value;
  const heatmap = element('heatmap');
  const readings = lines[line].stations.map(([stationId]) => [stationId, readCrowd(stationId, lead)]);
  const available = readings.filter(([, result]) => result.score != null).length;
  const status = demo.enabled ? 'Simulation is active.'
    : available ? available + ' of ' + readings.length + (lead ? ' stations with a forecast or estimate.' : ' stations with recent readings.')
      : lead ? 'No forecast or recent rider estimate for this time.' : 'No recent crowd readings for this line.';
  if (element('heat-status').textContent !== status) element('heat-status').textContent = status;
  const reportHint = demo.enabled ? 'Reports stay in the simulation.'
    : crowdSharingAvailable() ? 'Share your station and crowd level anonymously, or save it on this device.'
      : 'Reports are saved on this device. Shared reporting is unavailable.';
  if (element('report-hint').textContent !== reportHint) element('report-hint').textContent = reportHint;
  element('share-report').disabled = demo.enabled || !crowdSharingAvailable();
  const focusedStation = heatmap.contains(document.activeElement) ? document.activeElement.dataset.station : null;
  heatmap.replaceChildren(...readings.map(([stationId, result]) => {
    const cell = button('', () => setStation(stationId));
    cell.className = 'heat-' + crowdTint(result.score);
    cell.dataset.station = stationId;
    cell.setAttribute('aria-pressed', String(stationId === station));
    cell.append(node('strong', name(stationId)), node('span', crowdLabel(result.score)), node('small', result.source === 'Rider reports' ? 'Rider reports · unverified' : result.source));
    if (result.at != null) cell.append(node('small', 'Observed ' + timeText(result.at)));
    return cell;
  }));
  if (focusedStation) [...heatmap.children].find(cell => cell.dataset.station === focusedStation)?.focus({ preventScroll: true });
  const hazards = civicRows().filter(row => row.kind === 'hazard' && row.station === station && row.status !== 'resolved');
  element('hazards').textContent = hazards.length ? name(station) + ' · ' + hazards.length + ' ' +
    (demo.enabled ? 'simulated' : 'unverified') + ' street hazard report(s). Check conditions in person.' : 'No hazard report shown for the selected station.';
}

function numberField(data, key) {
  if (data.get(key) === '') return null;
  const value = Number(data.get(key));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function renderRoute() {
  if (!route.checkValidity()) return;
  const data = new FormData(route);
  const departure = demo.time ?? clockMinute(data.get('start'));
  const deadline = clockMinute(data.get('deadline'));
  const destination = data.get('to');
  const freshNetwork = actualNetwork();
  activeRoute = { from: data.get('from'), to: destination, nowMinute: departure,
    deadline: deadline == null ? null : deadline < departure && departure - deadline > 720 ? deadline + 1440 : deadline,
    budget: numberField(data, 'budget'), access: data.has('access'), crowd: data.has('crowd'), nextTrain: missed,
    first: numberField(data, 'first') || 0, last: numberField(data, 'last') || 0, extraCost: numberField(data, 'extra') || 0 };
  const result = planCommute({ ...activeRoute, conditions: demo.enabled ? demo.lines : freshNetwork?.lines, crowdOptions: crowdOptions() });
  activePlans = result.plans;
  const departureNote = missed ? 'Missed-train recovery uses an estimated next headway. ' : '';
  const warnings = [result.deadlineMiss && 'Earliest modeled arrival misses your deadline.', result.budgetMiss && 'Estimated cost exceeds your budget.'].filter(Boolean);
  const routeNote = activeRoute.access && result.plans.some(plan => plan.segments.some(leg =>
    [leg.from, leg.to].some(stop => freshNetwork?.stations?.[stop]?.stepFree === false))) ?
    ' Operator feed reports an access restriction on this itinerary. Confirm another way with station staff.' : '';
  const status = element('route-status');
  status.classList.toggle('v3-warning', Boolean(warnings.length || result.suspended || routeNote));
  status.textContent = (demo.enabled ? 'SIMULATED CONDITIONS · ' : '') + departureNote + [...warnings, result.reason + routeNote].join(' ');
  const cards = result.plans.map(plan => {
    const resultCard = card(plan.labels.join(' / '), plan.meetsConstraints ? 'Estimated itinerary' : 'Outside your constraints');
    resultCard.append(node('p', 'Start ' + clockLabel(plan.departure) + ' · arrive ' + clockLabel(plan.arrival) + ' · estimated ₹' + plan.fare));
    const list = node('ol');
    if (activeRoute.first) list.append(node('li', 'First mile · ' + activeRoute.first + ' min supplied by you'));
    for (const leg of plan.segments) list.append(node('li', lineName(leg.line, lang()) + ' · ' + name(leg.from) + ' → ' + name(leg.to) +
      ' · ' + clockLabel(leg.departure) + '–' + clockLabel(leg.arrival) + ' · crowd ' + crowdLabel(leg.score) +
      (leg.delay ? ' · includes ' + leg.delay + ' min delay' : '')));
    if (activeRoute.last) list.append(node('li', 'Last mile · ' + activeRoute.last + ' min supplied by you'));
    resultCard.append(list, node('p', plan.explanations.join(' ')));
    return resultCard;
  });
  const fromPin = name(activeRoute.from) + ' Pune Metro';
  const toPin = name(activeRoute.to) + ' Pune Metro';
  const origin = data.get('origin').trim() || fromPin;
  const end = data.get('destination').trim() || toPin;
  const links = node('div', '', 'v3-card');
  links.append(node('h4', result.suspended ? 'Compare another transport mode' : 'First and last mile'),
    link('Full trip in Maps', mapsDirections(origin, end, 'transit')));
  if (origin !== fromPin) {
    const first = node('p');
    first.append(link('First mile walking directions', mapsDirections(origin, fromPin, 'walking')));
    links.append(first);
  }
  if (end !== toPin) {
    const last = node('p');
    last.append(link('Last mile walking directions', mapsDirections(toPin, end, 'walking')), document.createTextNode(' · '),
      link('Compare transit', mapsDirections(toPin, end, 'transit')));
    links.append(last);
  }
  if (result.suspended) {
    const alternative = node('p');
    alternative.append(link('Compare road directions', mapsDirections(origin, end, 'driving')));
    links.append(alternative);
  }
  for (const option of result.reroutes || []) {
    const reroute = card('Surface transfer via ' + name(option.station), 'Verify with staff and Maps');
    const head = option.position === 'before';
    const from = head ? fromPin : name(option.station) + ' Pune Metro';
    const to = head ? name(option.station) + ' Pune Metro' : toPin;
    reroute.append(node('p', (head ? 'Before boarding' : 'After leaving the metro') + ' · ' +
      option.km + ' km straight-line to the alternate station. Times, costs and step-free access need confirmation.'));
    const legs = node('ul');
    for (const leg of option.legs) legs.append(node('li', lineName(leg.line, lang()) + ' · ' + name(leg.from) + ' → ' + name(leg.to)));
    reroute.append(legs, link('Check surface transfer directions', mapsDirections(from, to, 'transit')));
    cards.push(reroute);
  }
  cards.push(links);
  element('options').replaceChildren(...cards);
  element('route-actions').hidden = !cards.length || !activePlans.length;
  const destinationHazards = civicRows().filter(row => row.kind === 'hazard' && row.station === destination && row.status !== 'resolved');
  element('last-safety').textContent = (destinationHazards.length ? name(destination) + ' has ' + destinationHazards.length +
    ' ' + (demo.enabled ? 'simulated' : 'unverified') + ' hazard report(s). ' : '') +
    'For the last mile, confirm the exit with station staff and compare staffed, well-lit pickup points or public transit.';
  activeFetch++;
  element('explanation').textContent = '';
}

function renderGuide() {
  const instructions = {
    en: ['Check the line and direction on your station board.', 'Choose your destination before buying a ticket.',
      'Ask staff which gate and lift to use before you enter.', 'Verify the platform display and stand behind the marked line.',
      'Confirm your exit before looking up the bus stop or walking directions.'],
    mr: ['स्थानकावरील फलकावर मार्ग आणि दिशा तपासा.', 'तिकीट घेण्यापूर्वी उतरायचे स्थानक ठरवा.',
      'प्रवेश करण्यापूर्वी योग्य गेट आणि लिफ्टसाठी कर्मचाऱ्यांना विचारा.', 'फलाटावरील फलक तपासा आणि चिन्हांकित रेषेच्या मागे उभे रहा.',
      'बस थांबा किंवा पायी जाण्याचा मार्ग शोधण्यापूर्वी योग्य बाहेर पडण्याचा मार्ग तपासा.'],
    hi: ['स्टेशन बोर्ड पर लाइन और दिशा देखें।', 'टिकट लेने से पहले उतरने वाला स्टेशन चुनें।',
      'अंदर जाने से पहले सही गेट और लिफ्ट के लिए कर्मचारियों से पूछें।', 'प्लेटफ़ॉर्म डिस्प्ले देखें और चिह्नित रेखा के पीछे खड़े रहें।',
      'बस स्टॉप या पैदल मार्ग देखने से पहले सही निकास पता करें।']
  };
  const list = node('ol');
  for (const instruction of instructions[lang()] || instructions.en) list.append(node('li', instruction));
  element('guide').replaceChildren(list);
}

function recordCard(record, badge) {
  const result = card(record.title || kindLabels[record.kind] || 'Report', badge);
  result.append(node('p', (kindLabels[record.kind] || record.kind) + ' · ' + name(record.station) +
    (record.window ? ' · ' + record.window : '') + (record.date ? ' · ' + record.date : '')));
  if (record.detail) result.append(node('p', record.detail));
  if (record.tags) result.append(node('p', record.tags));
  return result;
}

function renderCommunity() {
  element('community-status').textContent = demo.enabled ? 'SIMULATED · Entries made here disappear when the simulation is reset.'
    : shared.mode === 'shared' ? 'Community sync is available. Shared posts are reviewed before appearing. Do not enter contact details or exact meeting points.'
    : 'Browser-only board. Use nicknames and station-level details. Sync is offline or unconfigured.';
  const rows = civicRows();
  const type = element('kind').value;
  const search = element('search').value.trim().toLowerCase();
  const publicKinds = ['lost', 'found', 'buddy', 'event', 'feedback'];
  const visible = rows.filter(row => publicKinds.includes(row.kind) && (!type || row.kind === type) &&
    (!search || [row.title, row.detail, row.tags, name(row.station)].some(field => field?.toLowerCase().includes(search))))
    .sort((a, b) => b.at - a.at);
  element('activity').replaceChildren(...visible.map(record => {
    const saved = local.some(row => row.id === record.id) || record.mine;
    const badge = demo.enabled ? 'Simulated' : record.status === 'pending' ? 'Pending review' : record.status === 'hidden' ? 'Hidden by moderator'
      : record.mine || record.status === 'visible' ? 'Shared' : 'This browser';
    const result = recordCard(record, badge);
    const controls = node('div', '', 'v3-actions');
    if (saved || demo.enabled) controls.append(button('Delete entry', () => updateRecord(record, 'delete')));
    else {
      controls.append(button('Hide on this device', () => {
        hidden.add(record.id);
        save(hiddenKey, [...hidden]);
        renderCommunity();
      }), button('Report to moderators', () => addRecord({ kind: 'report', station: record.station, target: record.id }, true)));
    }
    result.append(controls);
    return result;
  }));
  if (!visible.length) element('activity').append(node('p', 'No entries match this view.'));
  const profile = rows.find(row => row.kind === 'buddy' && (local.some(entry => entry.id === row.id) || row.mine));
  const partners = profile ? matchRiders(profile, rows.filter(row => row.kind === 'buddy' &&
    (row.status === 'visible' || row.status === 'local' || demo.enabled))) : [];
  element('matches').replaceChildren(...partners.slice(0, 6).map(record => {
    const result = recordCard(record, 'Buddy match');
    result.append(node('p', 'Same station and travel window. ' + (record.skills.length ? 'Shared interests: ' + record.skills.join(', ') : 'No shared skills listed.')));
    return result;
  }));
  const builders = profile?.consent === true ? matchBuilders(profile, rows.filter(row => row.status === 'visible' || row.status === 'local' || demo.enabled)) : [];
  element('builders').replaceChildren(...builders.slice(0, 6).map(record => {
    const result = recordCard(record, 'Skill match · ' + record.rank + '%');
    result.append(node('p', 'Shared interests: ' + record.skills.join(', ') + '. Different stations or travel windows are possible.'));
    return result;
  }));
  if (!builders.length) element('builders').append(node('p', 'Opt in with a buddy profile and shared interests to discover collaborators.'));
  const incidents = demo.enabled ? rows : admin.key ? admin.records : rows;
  const moderation = incidents.filter(record => record.status !== 'resolved' && record.status !== 'hidden' &&
    (admin.key && !demo.enabled ? (record.kind === 'incident' || record.status === 'pending') :
      ['incident', 'hazard', 'report'].includes(record.kind)));
  moderation.sort((a, b) => incidentRank(b) - incidentRank(a) || b.at - a.at);
  const queue = element('queue');
  queue.replaceChildren(...moderation.map(record => {
    const result = recordCard(record, demo.enabled ? 'Simulated queue' : admin.key ? 'Shared moderation' : 'Browser queue');
    if (record.kind === 'incident') result.append(node('p', 'Priority ' + incidentRank(record) +
      ' / 100 · category, people affected, interchange and recency.'));
    if (record.target) result.append(node('p', 'Reported entry: ' + (admin.records.find(row => row.id === record.target)?.title || record.target)));
    const controls = node('div', '', 'v3-actions');
    if (admin.key && !demo.enabled && !['incident', 'report'].includes(record.kind)) controls.append(button('Publish', () => updateRecord(record, 'visible')));
    if (admin.key && !demo.enabled && record.target) controls.append(button('Hide reported entry', () => updateRecord({ id: record.target }, 'hidden')));
    controls.append(button('Mark resolved', () => updateRecord(record, 'resolved')));
    if (admin.key && !demo.enabled) controls.append(button('Hide entry', () => updateRecord(record, 'hidden')));
    result.append(controls);
    return result;
  }));
  if (!queue.children.length) queue.append(node('p', 'No open reports in this queue.'));
  element('data-status').textContent = 'Network feed: ' + network.status + ' · Community: ' +
    (shared.mode === 'shared' ? 'shared moderation enabled'
      : shared.mode === 'crowd' ? 'shared crowd reports enabled' : 'browser only') +
    ' · A feed requires a server-side connection configured by the site operator.';
}

function render() {
  renderNetwork();
  renderCommunity();
  if (activeRoute) renderRoute();
}

async function refresh(announce = false) {
  const serial = ++refreshSerial;
  const results = await Promise.allSettled([
    request('/api/network'),
    request('/api/community', { headers: sharedHeaders() }),
    admin.key ? request('/api/community', { headers: sharedHeaders(admin.key) }) : Promise.resolve(null)
  ]);
  if (serial !== refreshSerial) return;
  const [net, community, queue] = results;
  network = net.status === 'fulfilled' ? net.value : { ...network, status: 'unavailable' };
  if (community.status === 'fulfilled') shared = community.value;
  else shared = { mode: 'local', records: [] };
  if (admin.key && queue.status === 'fulfilled' && queue.value) admin.records = queue.value.records;
  render();
  if (announce) notice('Connection check complete.');
}

async function addRecord(data, share = false) {
  const record = { ...data, id: id(), at: now(), status: 'local' };
  if (demo.enabled) {
    demo.reports.unshift(record);
    render();
    notice('Saved to the simulation only.');
    return true;
  }
  if (data.kind === 'report' && shared.mode !== 'shared') {
    notice('Moderator sync is unavailable. You can hide the entry on this device.');
    return;
  }
  if (share && (data.kind === 'crowd' ? crowdSharingAvailable() : shared.mode === 'shared')) {
    try {
      await request('/api/community', { method: 'POST', headers: { ...sharedHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(record) });
      record.synced = true;
      await refresh();
    } catch (error) {
      notice(error.message === 'crowdCooldown' ? 'Wait two minutes before reporting again at this station.'
        : error.message === 'invalid' ? 'Shared entry rejected. Check the required fields.'
          : 'Shared submission failed. Try again or save the report on this device.');
      return;
    }
  } else if (data.kind !== 'report') {
    local = [record, ...local].slice(0, 150);
    if (!save(recordKey, local)) {
      render();
      notice('Saved for this tab. Browser storage is unavailable.');
      return true;
    }
  }
  render();
  notice(record.synced ? (data.kind === 'crowd' ? 'Anonymous report shared.' : 'Sent to the moderation queue.') :
    'Saved in this browser.');
  return true;
}

async function updateRecord(record, action) {
  if (demo.enabled) {
    if (action === 'delete') demo.reports = demo.reports.filter(row => row.id !== record.id);
    else record.status = action;
  } else if (admin.key || shared.records.some(row => row.id === record.id) || record.mine) {
    try {
      await request('/api/community', { method: 'POST', headers: { ...sharedHeaders(admin.key), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: record.id, action }) });
      await refresh();
      notice('Entry updated.');
      return;
    } catch { notice('The shared entry could not be updated.'); return; }
  } else {
    if (action === 'delete') local = local.filter(row => row.id !== record.id);
    else record.status = action;
    save(recordKey, local);
  }
  render();
  notice('Entry updated.');
}

function setDemo() {
  if (!demo.enabled) demo.enabled = true;
}

async function explain() {
  const plan = activePlans[0];
  if (!plan || !activeRoute) return;
  const serial = ++activeFetch;
  element('explanation').textContent = 'Explaining this itinerary…';
  const question = element('route-question').value.trim();
  const facts = { ...activeRoute, simulated: demo.enabled, arrival: plan.arrival,
    departure: plan.departure, estimate: plan.fare, warnings: element('route-status').textContent };
  try {
    const result = await request('/api/route-explanation', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: lang(), facts, question }) });
    if (serial === activeFetch) element('explanation').textContent = result.source + ' · ' + result.text;
  } catch {
    if (serial === activeFetch) element('explanation').textContent = 'Rule-based explanation · ' + plan.explanations.join(' ');
  }
}

function tripQuery(trip) {
  return new URLSearchParams({ from: trip.from, to: trip.to, depart: clockLabel(trip.nowMinute),
    ...(trip.deadline == null ? {} : { arrive: clockLabel(trip.deadline % 1440) }),
    ...(trip.access ? { access: '1' } : {}) });
}

function restoreTrip(query, announce = false) {
  if (!isBoardable(query.get('from')) || !isBoardable(query.get('to'))) return;
  formField('from').value = query.get('from');
  formField('to').value = query.get('to');
  if (clockMinute(query.get('depart')) != null) formField('start').value = query.get('depart');
  const arrival = query.get('arrive');
  formField('deadline').value = clockMinute(arrival) == null ? '' : arrival;
  missed = false;
  formField('access').checked = query.get('access') === '1';
  renderRoute();
  if (announce) notice('Saved trip restored.');
}

const actions = {
  next() { missed = true; renderRoute(); },
  recover() {
    formField('from').value = element('recovery').value;
    formField('start').value = clockLabel(nowMinute());
    formField('first').value = '0';
    missed = false;
    renderRoute();
  },
  explain,
  'save-trip'() {
    if (!activeRoute) return;
    const stored = tripQuery(activeRoute).toString();
    if (save(tripKey, stored)) {
      element('saved').replaceChildren(button('Restore saved itinerary', () => restoreTrip(new URLSearchParams(stored), true)));
      notice('Saved on this device.');
    } else notice('Browser storage is unavailable.');
  },
  async 'share-trip'() {
    if (!activeRoute) return;
    const url = new URL('/', location.origin);
    url.search = tripQuery(activeRoute);
    url.hash = 'hub-route';
    try { await navigator.clipboard.writeText(url.href); notice('Copied a trip link without saved addresses or GPS.'); }
    catch { element('saved').replaceChildren(link('Open shareable trip link', url.href)); }
  },
  logout() { admin = { key: '', records: [] }; renderCommunity(); },
  refresh() { return refresh(true); },
  peak() {
    setDemo();
    demo.time = 8 * 60 + 30;
    formField('start').value = '08:30';
    formField('deadline').value = '09:30';
    formField('from').value = 'ramwadi';
    formField('to').value = 'deccan';
    formField('first').value = '0';
    formField('last').value = '0';
    formField('crowd').checked = true;
    missed = false;
    renderRoute();
    render();
  },
  delay() {
    setDemo();
    const line = element('demo-line').value;
    demo.lines[line] = { state: 'delayed', delay: Math.min(120, (demo.lines[line]?.delay || 0) + 15) };
    render();
    notice('Simulated 15-minute delay added to ' + lineName(line, lang()) + '.');
  },
  suspend() {
    setDemo();
    const line = element('demo-line').value;
    demo.lines[line] = { state: 'suspended', delay: 0 };
    render();
    notice('Simulated suspension added.');
  },
  spike() {
    setDemo();
    demo.bumps[selectedStation()] = 45;
    render();
    notice('Simulated crowd spike added at ' + name(selectedStation()) + '.');
  },
  incident() {
    setDemo();
    return addRecord({ kind: 'incident', category: 'access', people: 3, station: selectedStation(),
      title: 'Lift awaiting assistance', detail: 'Three travelers requested help with a step-free transfer.' });
  },
  reset() {
    Object.assign(demo, { enabled: false, time: null, lines: {}, bumps: {}, reports: [] });
    formField('start').value = p25.format(new Date());
    missed = false;
    render();
    notice('Simulation reset. Operator and browser data are restored.');
  }
};

root.addEventListener('click', event => {
  const action = event.target.closest('[data-v3-action]')?.dataset.v3Action;
  if (Object.hasOwn(actions, action || '')) actions[action]();
  const level = event.target.closest('[data-crowd]')?.dataset.crowd;
  if (level) {
    const key = selectedStation();
    if (civicRows().some(record => record.kind === 'crowd' && record.station === key &&
      (demo.enabled || record.mine || record.status === 'local') && now() - record.at < 120000)) {
      notice('Wait two minutes before reporting again at this station.');
      return;
    }
    addRecord({ kind: 'crowd', station: key, level }, element('share-report').checked);
  }
});

route.addEventListener('submit', event => { event.preventDefault(); missed = false; renderRoute(); });
route.addEventListener('change', event => {
  if (event.target.name === 'access') save('vaatsathi3-access', event.target.checked);
  if (activeRoute && event.target.name) renderRoute();
});
for (const field of ['station', 'heat-line', 'band']) element(field).addEventListener('change', renderNetwork);
element('kind').addEventListener('change', renderCommunity);
element('search').addEventListener('input', renderCommunity);

const communityForm = element('community-form');
communityForm.addEventListener('change', () => {
  const kind = communityForm.elements.namedItem('kind').value;
  for (const selector of ['buddy', 'event']) for (const label of root.querySelectorAll('[data-v3-' + selector + ']')) {
    label.hidden = selector !== kind;
  }
  communityForm.elements.namedItem('consent').required = kind === 'buddy';
  communityForm.elements.namedItem('date').required = kind === 'event';
});
for (const target of [communityForm, element('safety-form')]) target.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(target);
  const data = Object.fromEntries(form);
  const share = form.has('share');
  delete data.share;
  if (!data.title?.trim()) { notice('Enter a title first.'); return; }
  if (data.kind === 'buddy') data.consent = form.has('consent');
  if (data.people) data.people = Number(data.people);
  const saved = await addRecord(data, share);
  if (saved) {
    target.reset();
    target.dispatchEvent(new Event('change'));
  }
});

element('admin').addEventListener('submit', async event => {
  event.preventDefault();
  if (demo.enabled) { notice('Exit simulation to open the shared queue.'); return; }
  const input = event.currentTarget.elements.namedItem('key');
  const key = input.value;
  input.value = '';
  try {
    const snapshot = await request('/api/community', { headers: sharedHeaders(key) });
    if (snapshot.mode !== 'shared') throw Error();
    admin = { key, records: snapshot.records };
    renderCommunity();
    notice('Shared moderation queue opened.');
  } catch { notice('Shared moderation is unavailable or the key was not accepted.'); }
});

selectOptions();
element('station').value = 'district-court';
const confirmed = read('vaatsathi-current-station', '');
element('recovery').value = isBoardable(confirmed) ? confirmed : 'district-court';
document.addEventListener('vaatsathi:station-confirmed', event => {
  if (isBoardable(event.detail)) {
    element('recovery').value = event.detail;
    setStation(event.detail);
  }
});
formField('from').value = 'pcmc';
formField('to').value = 'ramwadi';
formField('start').value = p25.format(new Date());
formField('access').checked = read('vaatsathi3-access', false);
renderGuide();
renderRoute();
const savedTrip = read(tripKey, '');
if (savedTrip) element('saved').append(button('Restore saved itinerary', () => restoreTrip(new URLSearchParams(savedTrip), true)));
restoreTrip(new URLSearchParams(location.search));
render();
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
new MutationObserver(() => { selectOptions(); renderGuide(); render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
if (navigator.serviceWorker) navigator.serviceWorker.register('/metro-offline.js').catch(() => {});
