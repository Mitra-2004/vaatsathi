// Resolve Node’s lazy fetch globals before installing the SDK dispatcher.
const { fetch: nativeFetch, Response } = globalThis;
if (process.env.VAATSATHI_CROWD_BLOB_ENABLED === '1') {
  const { MockAgent, setGlobalDispatcher } = await import('undici');
  const agent = new MockAgent();
  setGlobalDispatcher(agent);
  agent.disableNetConnect();
  let crowdBlob;
  let version = 0;
  const store = 'https://teststore.private.blob.vercel-storage.com';
  agent.get(store).intercept({ path: '/station-crowd-reports.json?cache=0' }).reply(() => crowdBlob
    ? { statusCode: 200, data: crowdBlob, responseOptions: { headers: { etag: String(version) } } }
    : { statusCode: 404 }).persist();
  agent.get('https://blob-fixtures.example').intercept({ path: /.*/, method: 'PUT' }).reply(({ headers, body }) => {
    if (crowdBlob && new Headers(headers).get('x-if-match') !== String(version)) {
      return { statusCode: 412, data: { error: { code: 'precondition_failed' } } };
    }
    crowdBlob = String(body);
    version++;
    return { statusCode: 200, data: { url: store + '/station-crowd-reports.json' } };
  }).persist();
}
globalThis.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname === 'fixtures.example') {
    const observedAt = new Date(Date.now() - 20000).toISOString();
    const old = new Date(Date.now() - 15 * 60000).toISOString();
    if (url.pathname === '/crowd') return Response.json({ records: [
      { station:'district-court', level:'medium', observedAt, source:'Crowd test fixture' },
      { station:'wakad', level:'high', observedAt:old, source:'Crowd test fixture' }
    ] });
    return Response.json({ records: [
      { station:'district-court', route:'Fixture bus 1', observedAt, source:'Feeder test fixture', latitude:18.53, longitude:73.86 },
      { station:'district-court', route:'Stale vehicle', observedAt:old, source:'Feeder test fixture', latitude:18.53, longitude:73.86 }
    ] });
  }
  if (url.hostname === 'routes.googleapis.com') {
    const request = JSON.parse(options.body);
    if (request.travelMode === 'TRANSIT' && request.origin.address) {
      return Response.json({ routes:[{duration:'1777s',localizedValues:{transitFare:{text:'₹35.00'}}}] });
    }
    return Response.json({ routes:[{duration:'600s',distanceMeters:750}] });
  }
  if (url.hostname === 'generativelanguage.googleapis.com') {
    const request = JSON.parse(options.body);
    if (url.pathname.endsWith(':generateContent')) {
      const text = JSON.stringify({ next:'डावीकडे जा.', detail:'फलकावर डावा बाण आहे.', transcript:'लिफ्ट कुठे आहे?', signText:'← Lift' });
      return Response.json({ candidates:[{content:{parts:[{text}]}}] });
    }
    if (request.response_format?.type === 'audio') {
      return Response.json({ steps:[{type:'model_output',content:[{type:'audio',data:Buffer.from('RIFFtestWAVE').toString('base64')}]}] });
    }
    return Response.json({ steps:[{type:'model_output',content:[{type:'text',text:'Sample bus stop.',annotations:[
      { type:'place_citation', name:'Fixture stop', url:'https://maps.google.com/?q=fixture' },
      { type:'place_citation', name:'Unexpected domain', url:'https://fixtures.example/rejected' }
    ]}]}] });
  }
  return nativeFetch(input, options);
};
