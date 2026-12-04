import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metroJourney, lineName, mapsDirections, lines, isBoardable } from '../public/network.mjs';
import { nearbyStation, stationBusStops } from '../public/station-data.mjs';
import { readCrowd, readFeeder } from '../feeds.mjs';

test('same-line journeys and all ordered cross-line connections', () => {
  assert.deepEqual(metroJourney('pcmc','swargate'),[{line:'purple',from:'pcmc',to:'swargate'}]);
  const endpoints = {purple:'pcmc',blue:'vanaz',pink:'wakad'};
  for (const [from, origin] of Object.entries(endpoints)) {
    for (const [to, destination] of Object.entries(endpoints)) {
      if (from === to) continue;
      assert.deepEqual(metroJourney(origin,destination),[
        {line:from,from:origin,to:'district-court'},
        {line:to,from:'district-court',to:destination}
      ]);
    }
  }
  assert.deepEqual(metroJourney('vanaz','vanaz'),[]);
  assert.deepEqual(metroJourney('unknown','pcmc'),[]);
  assert.equal(lineName('blue','mr'),'निळा मार्ग');
  const directions = new URL(mapsDirections('A & B, Pune','C, Pune','walking'));
  assert.equal(directions.searchParams.get('origin'),'A & B, Pune');
  assert.equal(directions.searchParams.get('travelmode'),'walking');
});

test('full corridor boards, GPS accuracy bounds and scheduled bus connections', () => {
  assert.deepEqual(Object.values(lines).map(line=>line.stations.length),[14,16,23]);
  for (const id of ['range-hill','baner-gaon','baner-pashan','pink-shivajinagar','bhosale-nagar']) {
    assert.equal(isBoardable(id),false);
    assert.deepEqual(metroJourney(id,'district-court'),[]);
  }
  assert.deepEqual(nearbyStation(18.507185,73.805195,20),{id:'vanaz',meters:0});
  assert.equal(nearbyStation(18.507185,73.805195,220),null);
  assert.equal(nearbyStation(19.076,72.8777,20),null);
  assert.ok(stationBusStops.vanaz?.length >= 2);
  assert.ok(stationBusStops['balewadi-high-street']?.length);
  for (const [,meters,,,,count] of stationBusStops.vanaz) {
    assert.ok(meters <= 900);
    assert.ok(count > 0);
  }
});

test('feed freshness, invalid positions, and distinct days for crowd forecast', () => {
  const now = Date.parse('2026-12-03T04:35:00Z');
  const fixture = (date,level='medium') => ({station:'wakad',level,observedAt:date,source:'fixture'});
  const live = fixture('2026-12-03T04:34:00Z');
  const history = ['02','01','30','27','26'].map((day,i) =>
    fixture(`2026-${i < 2 ? '12' : '11'}-${day}T05:12:00Z`,i === 0 ? 'high' : 'low'));
  assert.deepEqual(readCrowd([live,...history],'wakad',now).forecast,{
    level:'low',at:'2026-12-03T05:05:00.000Z',sampleDays:5
  });
  assert.equal(readCrowd([live,history[0],history[0]],'wakad',now).forecast,null);
  assert.equal(readCrowd(history,'wakad',now),null);
  const bus = {station:'wakad',route:'Fixture 1',source:'fixture',observedAt:live.observedAt,latitude:18.59,longitude:73.76};
  assert.equal(readFeeder([bus,{...bus,latitude:91},{...bus,observedAt:'2026-12-03T00:00:00Z'}],'wakad',now).length,1);
});

async function withServer(t, extras, run) {
  const child = spawn(process.execPath,['--import','./test/google-fixtures.mjs','server.mjs'],{
    env:{...process.env,PORT:'0',GEMINI_API_KEY:'',GOOGLE_ROUTES_API_KEY:'',VAATSATHI_CROWD_FEED_URL:'',VAATSATHI_FEEDER_FEED_URL:'',...extras},
    stdio:['ignore','pipe','inherit']
  });
  const stopped = once(child,'exit');
  t.after(async () => { if (child.exitCode === null) child.kill(); await stopped; });
  const [output] = await Promise.race([once(child.stdout,'data'),stopped.then(() => {throw Error('server exited');}),setTimeout(4000,null,{ref:false}).then(() => {throw Error('server startup timed out');})]);
  const port = String(output).match(/port (\d+)/)?.[1];
  assert.ok(port);
  const base = `http://127.0.0.1:${port}`;
  const get = path => fetch(base+path);
  const post = (path,data) => fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  await run(get,post);
}

test('production-shaped HTTP fallback without keys or feeds', async t => {
  await withServer(t,{},async (get,post) => {
    assert.match(await (await get('/')).text(),/Plan your commute/);
    assert.equal((await get('/mobility.mjs')).status,200);
    assert.equal((await get('/network.mjs')).status,200);
    assert.equal((await get('/station-data.mjs')).status,200);
    assert.equal((await get('/.env.example')).status,404);
    assert.deepEqual(await (await get('/api/status')).json(),{live:false});
    assert.deepEqual(await (await get('/api/mobility?station=wakad')).json(),{station:'wakad',configured:false,crowd:null,feeder:[]});
    assert.equal((await get('/api/mobility?station=unknown')).status,400);
    assert.deepEqual(await (await post('/api/journey',{from:'pcmc',to:'ramwadi'})).json(),{estimate:null});
    assert.equal((await post('/api/journey',{from:'pcmc',to:'pcmc'})).status,400);
    assert.equal((await post('/api/assist',{question:'Where is the lift?'})).status,503);
  });
});

test('Gemini, Maps and operator-feed integrations with fixture responses', async t => {
  await withServer(t,{
    GEMINI_API_KEY:'test', GOOGLE_ROUTES_API_KEY:'test',
    VAATSATHI_CROWD_FEED_URL:'https://fixtures.example/crowd',
    VAATSATHI_FEEDER_FEED_URL:'https://fixtures.example/feeder'
  },async (get,post) => {
    assert.deepEqual(await (await get('/api/status')).json(),{live:true});
    const forecast = await (await get('/api/mobility?station=district-court')).json();
    assert.equal(forecast.crowd.level,'medium');
    assert.equal(forecast.feeder.length,1);
    assert.equal((await (await get('/api/mobility?station=wakad')).json()).crowd,null);
    const trip = await (await post('/api/journey',{from:'pcmc',to:'ramwadi'})).json();
    assert.deepEqual(trip.estimate,{seconds:1777,fare:'₹35.00'});
    const assist = await (await post('/api/assist',{question:'Where is the lift?',locale:'mr',metroLine:'purple',image:{mimeType:'image/jpeg',data:'AAAA'},audio:{mimeType:'audio/wav',data:'AAAA'}})).json();
    assert.equal(assist.next,'डावीकडे जा.');
    const route = await (await post('/api/assist',{mode:'last',station:'Vanaz',destination:'Museum',position:{latitude:18.51,longitude:73.81,accuracy:17},atExit:true,stepFree:true})).json();
    assert.match(route.next,/step-free/);
    assert.equal(route.sources.length,1);
    assert.equal(route.routes.walk.meters,750);
    const speech = await post('/api/speech',{text:'पुढे जा.'});
    assert.equal(speech.headers.get('content-type'),'audio/wav');
    assert.equal(Buffer.from(await speech.arrayBuffer()).subarray(0,4).toString(),'RIFF');
  });
});
