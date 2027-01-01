import { lines, stations, lineName, stationName, metroJourney, mapsDirections, mapsSearch, isBoardable } from '/network.mjs';
import { stationBusStops, nearbyStation } from '/station-data.mjs';

const copy = {
  en: {
    hero1:'Beyond stations.',hero2:'Towards destinations.',intro:'Plan your trip across Pune, compare the last mile and get help in the language you use every day.',start:'Plan my commute',signCta:'Read a sign',
    replayIntro:'Replay intro',stationBoard:'Stations',stationCount:'stations',stationNote:'Tap a station to mark your location.',locateStation:'Find nearby station',confirmStation:'Use this station',clearStation:'Clear',currentStation:'Current station',checkService:'Check opening',interchange:'Interchange',gpsChecking:'Looking for a station near you…',gpsNoMatch:'Couldn’t match your location to a nearby station. Tap a station to select it.',gpsSuggestion:'Nearby station',stopRoutes:'Routes',moreRoutes:'more',crowdStatus:'Crowd level',feederStatus:'Live feeders',unavailable:'Unavailable',stopHeading:'Nearby bus stops',stopUnavailable:'Nearby stop data is unavailable for this station.',scheduleSource:'PMPML timetable data · straight-line distances · not live',liveSource:'Open live bus tracker ↗',serviceInfo:'Service information',osm:'Station locations © OpenStreetMap contributors',
    linePicker:'Metro lines',lineInfo:'Metro line information',journey:'Plan your commute',journeySub:'See where to change trains, connect the first and last mile, and compare the cost of a regular trip.',
    origin:'Start address (optional)',destination:'Final destination (optional)',originHint:'e.g. Home or a landmark',destHint:'e.g. College or office',board:'Board at',leave:'Get off at',plan:'Build journey',saved:'Use saved trip',
    conditions:'Crowds and feeder buses',chooseStation:'Check a station',pmpml:'Live buses in Apli PMPML ↗',
    cost:'Compare commute costs',costNote:'Enter your own per-trip totals to compare the same journey. Use the same direction for both.',current:'Usual trip (₹)',alternative:'Metro + connections (₹)',trips:'One-way trips per month',compare:'Compare costs',
    access:'Access and station support',accessNote:'Ask station staff to confirm a lift or step-free exit. Keep a trip link ready to share with someone you trust.',
    stationHelp:'Operator help and contacts ↗',report:'Log a station issue',issueLift:'Lift or step-free access',issueSign:'Unclear or missing signs',issueBus:'Missing feeder connection',issueWalk:'Footpath or crossing issue',issueCrowd:'Crowding',
    reportNote:'Uses the station selected above. Notes stay on this device until you download them.',log:'Save issue',export:'Download CSV',
    about:'About VaatSathi',vision:'VaatSathi helps Pune commuters put an entire journey together in one place. Its goals are to lower everyday travel costs, make public transport easier to use independently, and highlight recurring accessibility and connection gaps.',
    whole:'Entire trip in Google Maps',first:'First mile (walk)',last:'Last mile (walk)',bus:'Last mile (bus / transit)',road:'Last mile (road for auto)',save:'Save on this device',share:'Copy Google Maps link',
    transfer:'Change trains at District Court.',confirm:'Schematic route. Check current service and use station signs for the interchange.',pickDifferent:'Choose different boarding and exit stations.',savedOk:'Trip saved on this device.',copied:'Google Maps link copied.',copyError:'Open the Google Maps link to share it.',
    noCrowd:'Live crowd data unavailable at this station.',noFeeder:'Live feeder positions unavailable here. Use Apli PMPML for live bus tracking.',nearBus:'Nearby bus stops in Google Maps ↗',
    crowdNow:'Reported crowd level',crowdNext:'Feed forecast',crowdEstimate:'Historical estimate',sampleDays:'sample days',crowdLow:'Light',crowdMedium:'Moderate',crowdHigh:'Busy',updated:'Updated',feederVehicle:'Feeder',feederMap:'Vehicle position ↗',
    logged:'Issue saved on this device.',noLogs:'Save an issue before downloading.',storageError:'This browser could not save the changes.',
    less:'Estimated monthly savings',more:'Estimated extra monthly cost',same:'Both options have the same estimated monthly cost.',usualMonth:'Usual per month',newMonth:'Metro + connections per month',
    timing:'Calculate when to leave',arrival:'Arrive by (Pune time)',tripMinutes:'Your travel estimate (min)',buffer:'Extra minutes for delays',leaveBy:'Leave by',previousDay:'previous day',departureNote:'Based on your travel estimate and buffer.',forget:'Forget saved trip',forgot:'Saved trip removed.',diary:'My crowd diary',crowdLabel:'What did you observe?',storeCrowd:'Save to this device',yourLog:'Private observation',issueSafety:'Safety concern',issueTicket:'Ticketing issue',issueNote:'Note (optional, no personal information)',reportCount:'Issues saved on this device',
    estimated:'Google Maps transit estimate',minutes:'min',fareMissing:'Fare unavailable from Google Maps',compareMissing:'Enter a valid cost for each option and a whole number of trips.'
  },
  mr: {
    hero1:'स्टेशनच्या पलीकडे.',hero2:'तुमच्या गंतव्यापर्यंत.',intro:'पुण्यातील संपूर्ण प्रवास ठरवा, स्टेशननंतरचा मार्ग निवडा आणि आपल्या भाषेत मदत मिळवा.',start:'प्रवास ठरवा',signCta:'फलक वाचा',
    replayIntro:'प्रारंभ पुन्हा पाहा',stationBoard:'स्थानके',stationCount:'स्थानके',stationNote:'तुमचे स्थान निवडण्यासाठी स्टेशनवर टॅप करा.',locateStation:'जवळचे स्टेशन शोधा',confirmStation:'हे स्टेशन निवडा',clearStation:'काढा',currentStation:'सध्याचे स्टेशन',checkService:'सेवा तपासा',interchange:'बदल स्थानक',gpsChecking:'जवळचे स्टेशन शोधत आहोत…',gpsNoMatch:'जवळचे स्टेशन निश्चित झाले नाही. यादीतून स्टेशन निवडा.',gpsSuggestion:'जवळचे स्टेशन',stopRoutes:'बस मार्ग',moreRoutes:'आणखी',crowdStatus:'गर्दी',feederStatus:'थेट फीडर बस',unavailable:'उपलब्ध नाही',stopHeading:'जवळचे बस थांबे',stopUnavailable:'या स्टेशनजवळच्या बस थांब्यांची माहिती उपलब्ध नाही.',scheduleSource:'PMPML वेळापत्रक · सरळ रेषेतील अंतर · थेट माहिती नाही',liveSource:'थेट बस ट्रॅकर उघडा ↗',serviceInfo:'सेवेची माहिती',osm:'स्थानके © OpenStreetMap contributors',
    linePicker:'मेट्रो मार्ग',lineInfo:'मेट्रो मार्गाची माहिती',journey:'तुमचा प्रवास ठरवा',journeySub:'मेट्रो कुठे बदलायची, स्टेशनपर्यंत आणि स्टेशनपासून कसे जायचे, आणि खर्च किती हे पाहा.',
    origin:'सुरुवातीचा पत्ता (ऐच्छिक)',destination:'अंतिम ठिकाण (ऐच्छिक)',originHint:'उदा. घर किंवा ओळखीचे ठिकाण',destHint:'उदा. कॉलेज किंवा कार्यालय',board:'या स्टेशनवर चढा',leave:'या स्टेशनवर उतरा',plan:'प्रवासाचा मार्ग पाहा',saved:'जतन केलेला प्रवास वापरा',
    conditions:'गर्दी आणि फीडर बस',chooseStation:'स्टेशन निवडा',pmpml:'Apli PMPML मध्ये थेट बस पाहा ↗',
    cost:'प्रवासाच्या खर्चाची तुलना',costNote:'एकाच दिशेच्या प्रवासासाठी दोन्ही मार्गांचा एकूण खर्च लिहा.',current:'नेहमीचा प्रवास (₹)',alternative:'मेट्रो आणि जोडप्रवास (₹)',trips:'महिन्यातील एकेरी प्रवास',compare:'खर्चाची तुलना करा',
    access:'सुलभ प्रवेश आणि स्टेशन मदत',accessNote:'लिफ्ट किंवा पायऱ्या नसलेला बाहेरचा मार्ग कर्मचाऱ्यांकडून तपासा. विश्वासू व्यक्तीला पाठवण्यासाठी प्रवासाची लिंक ठेवा.',
    stationHelp:'मेट्रो मदत आणि संपर्क ↗',report:'स्टेशनची अडचण नोंदवा',issueLift:'लिफ्ट किंवा पायऱ्या नसलेला मार्ग',issueSign:'अस्पष्ट किंवा नसलेले फलक',issueBus:'फीडर बसची जोडणी नाही',issueWalk:'पदपथ किंवा रस्ता ओलांडण्याची अडचण',issueCrowd:'गर्दी',
    reportNote:'वर निवडलेले स्टेशन वापरले जाईल. डाउनलोड करेपर्यंत नोंदी या उपकरणावर राहतात.',log:'नोंद जतन करा',export:'CSV डाउनलोड करा',
    about:'वाटसाथीविषयी',vision:'वाटसाथी पुण्यातील संपूर्ण प्रवास एका ठिकाणी आखायला मदत करते. रोजचा खर्च कमी करणे, स्वतंत्र प्रवास सुलभ करणे आणि जोडणीतील व सुलभतेतील अडचणी समजून घेणे ही त्याची उद्दिष्टे आहेत.',
    whole:'संपूर्ण मार्ग Google Maps मध्ये',first:'स्टेशनपर्यंत पायी',last:'स्टेशनपासून पायी',bus:'स्टेशनपासून बसने',road:'स्टेशनपासून रिक्षासाठी रस्ता',save:'या उपकरणावर जतन करा',share:'Google Maps लिंक कॉपी करा',
    transfer:'जिल्हा न्यायालय स्टेशनवर मेट्रो बदला.',confirm:'हा मार्गाचा आराखडा आहे. सध्याची सेवा तपासा आणि स्टेशनमधील फलक पाहा.',pickDifferent:'चढण्याचे आणि उतरण्याचे स्टेशन वेगवेगळे निवडा.',savedOk:'प्रवास या उपकरणावर जतन केला.',copied:'Google Maps लिंक कॉपी केली.',copyError:'शेअर करण्यासाठी Google Maps लिंक उघडा.',
    noCrowd:'या स्टेशनची सध्याची गर्दी उपलब्ध नाही.',noFeeder:'फीडर बसचे सध्याचे स्थान येथे उपलब्ध नाही. थेट बस पाहण्यासाठी Apli PMPML वापरा.',nearBus:'Google Maps मध्ये जवळचे बस थांबे ↗',
    crowdNow:'नोंदवलेली गर्दी',crowdNext:'फीडमधील अंदाज',crowdEstimate:'जुन्या नोंदींवर आधारित अंदाज',sampleDays:'दिवसांच्या नोंदी',crowdLow:'कमी',crowdMedium:'मध्यम',crowdHigh:'जास्त',updated:'अद्ययावत',feederVehicle:'फीडर बस',feederMap:'बसचे ठिकाण ↗',
    logged:'नोंद या उपकरणावर जतन केली.',noLogs:'डाउनलोडपूर्वी अडचण नोंदवा.',storageError:'या ब्राउझरमध्ये बदल जतन झाले नाहीत.',
    less:'अंदाजे मासिक बचत',more:'अंदाजे वाढीव मासिक खर्च',same:'दोन्ही पर्यायांचा अंदाजे मासिक खर्च समान आहे.',usualMonth:'नेहमीचा मासिक खर्च',newMonth:'मेट्रो आणि जोडप्रवासाचा मासिक खर्च',
    timing:'कधी निघायचे ते ठरवा',arrival:'पोहोचण्याची वेळ (पुण्याची वेळ)',tripMinutes:'प्रवासाचा तुमचा अंदाज (मि.)',buffer:'विलंबासाठी जादा मिनिटे',leaveBy:'या वेळेपर्यंत निघा',previousDay:'आदल्या दिवशी',departureNote:'तुमचा अंदाज आणि जादा मिनिटांवर आधारित.',forget:'जतन केलेला प्रवास काढा',forgot:'जतन केलेला प्रवास काढला.',diary:'माझी गर्दीची नोंद',crowdLabel:'तुम्हाला किती गर्दी दिसली?',storeCrowd:'या उपकरणावर जतन करा',yourLog:'खाजगी नोंद',issueSafety:'सुरक्षेची अडचण',issueTicket:'तिकिटाची अडचण',issueNote:'नोंद (ऐच्छिक, वैयक्तिक माहिती नको)',reportCount:'या उपकरणावर जतन केलेल्या अडचणी',
    estimated:'Google Maps प्रवासाचा अंदाज',minutes:'मि.',fareMissing:'Google Maps वर भाडे उपलब्ध नाही',compareMissing:'दोन्ही खर्च आणि प्रवासांची पूर्ण संख्या योग्यरीत्या लिहा.'
  },
  hi: {
    hero1:'स्टेशन से आगे।',hero2:'आपकी मंज़िल तक।',intro:'पुणे में अपना पूरा सफ़र तय करें, स्टेशन के बाद का रास्ता चुनें और अपनी भाषा में मदद पाएँ।',start:'सफ़र की योजना बनाएँ',signCta:'बोर्ड पढ़ें',
    replayIntro:'शुरुआत फिर देखें',stationBoard:'स्टेशन',stationCount:'स्टेशन',stationNote:'अपनी जगह चुनने के लिए स्टेशन पर टैप करें।',locateStation:'पास का स्टेशन खोजें',confirmStation:'यह स्टेशन चुनें',clearStation:'हटाएँ',currentStation:'मौजूदा स्टेशन',checkService:'सेवा जाँचें',interchange:'इंटरचेंज',gpsChecking:'आपके पास स्टेशन खोज रहे हैं…',gpsNoMatch:'पास का स्टेशन तय नहीं हो सका। सूची से अपना स्टेशन चुनें।',gpsSuggestion:'पास का स्टेशन',stopRoutes:'बस रूट',moreRoutes:'और',crowdStatus:'भीड़',feederStatus:'लाइव फ़ीडर',unavailable:'उपलब्ध नहीं',stopHeading:'पास के बस स्टॉप',stopUnavailable:'इस स्टेशन के पास के बस स्टॉप की जानकारी उपलब्ध नहीं है।',scheduleSource:'PMPML समय-सारणी · सीधी दूरी · लाइव जानकारी नहीं',liveSource:'लाइव बस ट्रैकर खोलें ↗',serviceInfo:'सेवा की जानकारी',osm:'स्टेशन © OpenStreetMap contributors',
    linePicker:'मेट्रो लाइनें',lineInfo:'मेट्रो लाइन की जानकारी',journey:'अपने सफ़र की योजना बनाएँ',journeySub:'देखें कि मेट्रो कहाँ बदलें, स्टेशन तक और स्टेशन से आगे कैसे जाएँ, और खर्च कितना है।',
    origin:'शुरुआती पता (वैकल्पिक)',destination:'आखिरी मंज़िल (वैकल्पिक)',originHint:'जैसे घर या कोई पहचान',destHint:'जैसे कॉलेज या दफ़्तर',board:'इस स्टेशन से चढ़ें',leave:'इस स्टेशन पर उतरें',plan:'सफ़र का रास्ता देखें',saved:'सहेजा हुआ सफ़र खोलें',
    conditions:'भीड़ और फ़ीडर बसें',chooseStation:'स्टेशन चुनें',pmpml:'Apli PMPML में लाइव बसें देखें ↗',
    cost:'सफ़र के खर्च की तुलना',costNote:'एक ही दिशा में उसी सफ़र के लिए दोनों विकल्पों की कुल लागत डालें।',current:'रोज़ का सफ़र (₹)',alternative:'मेट्रो और आगे का सफ़र (₹)',trips:'महीने में एकतरफ़ा सफ़र',compare:'खर्च की तुलना करें',
    access:'सुलभ पहुँच और स्टेशन सहायता',accessNote:'लिफ़्ट या बिना सीढ़ियों वाला निकास स्टेशन के कर्मचारियों से पूछें। किसी भरोसेमंद व्यक्ति के साथ साझा करने के लिए सफ़र का लिंक रखें।',
    stationHelp:'मेट्रो सहायता और संपर्क ↗',report:'स्टेशन की दिक्कत दर्ज करें',issueLift:'लिफ़्ट या बिना सीढ़ियों का रास्ता',issueSign:'अस्पष्ट या गायब बोर्ड',issueBus:'फ़ीडर बस कनेक्शन की कमी',issueWalk:'फ़ुटपाथ या सड़क पार करने की दिक्कत',issueCrowd:'भीड़',
    reportNote:'ऊपर चुना गया स्टेशन इस्तेमाल होगा। डाउनलोड तक नोट इसी डिवाइस पर रहेंगे।',log:'दिक्कत सहेजें',export:'CSV डाउनलोड करें',
    about:'वाटसाथी के बारे में',vision:'वाटसाथी पुणे के यात्रियों को पूरा सफ़र एक जगह तय करने में मदद करता है। लक्ष्य है रोज़ का खर्च घटाना, स्वतंत्र यात्रा आसान बनाना और पहुँच व कनेक्शन की समस्याएँ पहचानना।',
    whole:'पूरा सफ़र Google Maps में',first:'स्टेशन तक पैदल',last:'स्टेशन से पैदल',bus:'स्टेशन से बस',road:'स्टेशन से ऑटो के लिए सड़क का रास्ता',save:'इस डिवाइस पर सहेजें',share:'Google Maps लिंक कॉपी करें',
    transfer:'ज़िला न्यायालय स्टेशन पर मेट्रो बदलें।',confirm:'यह एक रूट रूपरेखा है। वर्तमान सेवा और स्टेशन के बोर्ड जाँचें।',pickDifferent:'चढ़ने और उतरने के लिए अलग-अलग स्टेशन चुनें।',savedOk:'सफ़र इस डिवाइस पर सहेजा गया।',copied:'Google Maps लिंक कॉपी हुआ।',copyError:'साझा करने के लिए Google Maps लिंक खोलें।',
    noCrowd:'इस स्टेशन की मौजूदा भीड़ की जानकारी उपलब्ध नहीं है।',noFeeder:'फ़ीडर बस की लाइव जगह यहाँ उपलब्ध नहीं है। लाइव बसों के लिए Apli PMPML देखें।',nearBus:'Google Maps में पास के बस स्टॉप ↗',
    crowdNow:'दर्ज भीड़',crowdNext:'फ़ीड का पूर्वानुमान',crowdEstimate:'पुराने रिकॉर्ड पर आधारित अनुमान',sampleDays:'दिनों का रिकॉर्ड',crowdLow:'कम',crowdMedium:'मध्यम',crowdHigh:'ज़्यादा',updated:'अपडेट',feederVehicle:'फ़ीडर बस',feederMap:'बस की जगह ↗',
    logged:'दिक्कत इस डिवाइस पर दर्ज हुई।',noLogs:'डाउनलोड से पहले दिक्कत दर्ज करें।',storageError:'इस ब्राउज़र में बदलाव सहेजे नहीं जा सके।',
    less:'महीने की अनुमानित बचत',more:'महीने का अनुमानित अतिरिक्त खर्च',same:'दोनों का अनुमानित मासिक खर्च बराबर है।',usualMonth:'रोज़ के सफ़र का मासिक खर्च',newMonth:'मेट्रो और आगे के सफ़र का मासिक खर्च',
    timing:'निकलने का समय निकालें',arrival:'पहुँचने का समय (पुणे समय)',tripMinutes:'सफ़र का आपका अनुमान (मिनट)',buffer:'देरी के लिए अतिरिक्त मिनट',leaveBy:'इस समय तक निकलें',previousDay:'पिछले दिन',departureNote:'आपके सफ़र के अनुमान और अतिरिक्त समय पर आधारित।',forget:'सहेजा हुआ सफ़र हटाएँ',forgot:'सहेजा हुआ सफ़र हटा दिया गया।',diary:'मेरी भीड़ डायरी',crowdLabel:'आपने कितनी भीड़ देखी?',storeCrowd:'इस डिवाइस पर सहेजें',yourLog:'निजी रिकॉर्ड',issueSafety:'सुरक्षा की दिक्कत',issueTicket:'टिकट की दिक्कत',issueNote:'नोट (वैकल्पिक, निजी जानकारी न डालें)',reportCount:'इस डिवाइस पर दर्ज दिक्कतें',
    estimated:'Google Maps सफ़र का अनुमान',minutes:'मि.',fareMissing:'Google Maps में किराया उपलब्ध नहीं है',compareMissing:'दोनों खर्च और सफ़रों की सही पूरी संख्या डालें।'
  }
};

const byId = id => document.getElementById(id);
const selectAll = selector => [...document.querySelectorAll(selector)];
const storage = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`vaatsathi-${key}`)) ?? fallback; } catch { return fallback; }
  },
  remove(key) {
    try { localStorage.removeItem(`vaatsathi-${key}`); return true; } catch { return false; }
  },
  set(key, value) {
    try { localStorage.setItem(`vaatsathi-${key}`, JSON.stringify(value)); return true; } catch { return false; }
  }
};
let locale = 'en';
let active = storage.get('line', 'pink');
if (typeof active !== 'string' || !Object.hasOwn(lines, active)) active = 'pink';
let currentStation = storage.get('current-station');
if (!isBoardable(currentStation)) currentStation = null;
let gpsSuggestion;
let locationStatus;
let selectedTrip;
let latestCost;
let latestCivic;
let routeRequest;
let feedRequest;
let feeds;
let feedTimer;
const m = key => copy[locale][key] ?? copy.en[key];
const station = id => stationName(id, locale);
const line = id => lineName(id, locale);
const corridorName = id => `${station(lines[id].stations.at(0)[0])} → ${station(lines[id].stations.at(-1)[0])}`;
const address = id => `${stationName(id, 'en')} Metro Station, Pune`;
const inPune = value => /\bpune\b/i.test(value) ? value : `${value}, Pune`;
const uiLocale = () => `${locale}-IN`;
const money = value => new Intl.NumberFormat(uiLocale(), { style:'currency', currency:'INR', maximumFractionDigits:2 }).format(value);

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function link(text, href) {
  const el = node('a', text);
  Object.assign(el, { href, target:'_blank', rel:'noopener noreferrer' });
  return el;
}
function quiet(text, fn) {
  const el = node('button', text, 'quiet');
  el.type = 'button';
  el.addEventListener('click', fn);
  return el;
}
function lineStations() {
  return lines[active].stations.map(row => row[0]);
}
function setOptions(id, ids, fallback) {
  const select = byId(id);
  const prev = select.value;
  select.replaceChildren(...ids.map(value => new Option(station(value), value)));
  select.value = ids.includes(prev) ? prev : fallback;
}
function renderStationStatus() {
  const message = locationStatus ? m(locationStatus) : gpsSuggestion
    ? `${m('gpsSuggestion')}: ${station(gpsSuggestion.id)}`
    : currentStation ? `${m('currentStation')}: ${station(currentStation)}` : '';
  const bar = byId('station-status');
  if (bar.textContent !== message) bar.textContent = message;
  byId('confirm-station').hidden = !gpsSuggestion;
  byId('clear-station').hidden = !currentStation || Boolean(gpsSuggestion);
}
function renderStationTrack(animate) {
  const track = byId('station-track');
  const ids = lineStations();
  track.style.setProperty('--rows-desktop', Math.ceil(ids.length / 3));
  track.style.setProperty('--rows-tablet', Math.ceil(ids.length / 2));
  byId('station-board-summary').textContent = `${line(active)} · ${new Intl.NumberFormat(uiLocale()).format(ids.length)} ${m('stationCount')}`;
  track.replaceChildren(...ids.map((id, index) => {
    const row = node('li', '', 'station-row');
    row.dataset.station = id;
    const available = isBoardable(id);
    const selected = id === currentStation;
    const cell = node(available ? 'button' : 'div', '', 'station-cell');
    const mark = node('span', '', 'station-marker');
    mark.setAttribute('aria-hidden','true');
    const title = node('span', station(id), 'station-title');
    const sub = node('span', '', 'station-sub');
    const badge = selected ? m('currentStation') : !available ? m('checkService') : id === 'district-court' ? m('interchange') : '';
    if (badge) sub.append(node('span',badge,'station-badge'));
    cell.append(mark,title,sub);
    row.style.setProperty('--station-delay', `${Math.min(index,9)*18}ms`);
    if (available) {
      cell.type = 'button';
      cell.setAttribute('aria-pressed',String(selected));
      cell.addEventListener('click', () => pinStation(id, { focus:true }));
    } else row.classList.add('service-check');
    if (selected) row.classList.add('current-station');
    if (selected && animate) row.classList.add('station-pop');
    row.append(cell);
    return row;
  }));
}
function renderLine({ reset = false, animate = false } = {}) {
  document.body.dataset.line = active;
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.body.classList.remove('changing-line');
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('changing-line')));
  }
  const current = lines[active];
  byId('hero-line').textContent = `Pune Metro · ${line(active)}`;
  byId('hero-number').textContent = String(current.number).padStart(2,'0');
  byId('hero-from').textContent = station(current.stations.at(0)[0]);
  byId('hero-to').textContent = station(current.stations.at(-1)[0]);
  byId('line-source').href = current.source;
  byId('station-help').href = active === 'pink' ? current.source : 'https://punemetrorail.org/customer-care?lang=en-US';
  for (const el of selectAll('[data-line-choice]')) el.setAttribute('aria-pressed', el.dataset.lineChoice === active);
  for (const el of selectAll('[data-line-title]')) el.textContent = line(el.dataset.lineTitle);
  for (const el of selectAll('[data-line-ends]')) el.textContent = corridorName(el.dataset.lineEnds);
  const available = lineStations().filter(isBoardable);
  byId('stations').replaceChildren(...available.map(id => new Option(station(id), station(id))));
  const ids = [...stations.keys()].filter(isBoardable);
  const first = available.at(0);
  const here = available.includes(currentStation) ? currentStation : first;
  const last = available.at(-1);
  setOptions('board-station',ids,here);
  setOptions('leave-station',ids,last);
  setOptions('feed-station',available,here);
  if (reset) {
    byId('board-station').value = here;
    byId('leave-station').value = here === last ? first : last;
    byId('feed-station').value = here;
    selectedTrip = undefined;
    routeRequest?.abort();
    renderTrip();
    byId('journey-status').textContent = '';
  }
  renderStationTrack(animate);
  renderStationStatus();
  if (reset) refreshFeed();
  else renderFeed();
}
function pinStation(id, { focus = false } = {}) {
  if (!isBoardable(id)) return;
  currentStation = id;
  byId('station').value = station(id);
  storage.set('current-station',id);
  document.dispatchEvent(new CustomEvent('vaatsathi:station-confirmed', { detail: id }));
  gpsSuggestion = undefined;
  locationStatus = undefined;
  if (!lineStations().includes(id)) {
    active = Object.keys(lines).find(key => lines[key].stations.some(([stop]) => stop === id));
    storage.set('line',active);
    renderLine({ reset:true, animate:true });
  } else {
    byId('board-station').value = id;
    if (byId('leave-station').value === id) byId('leave-station').value = lineStations().filter(isBoardable).find(stop => stop !== id);
    byId('feed-station').value = id;
    selectedTrip = undefined;
    routeRequest?.abort();
    renderTrip();
    byId('journey-status').textContent = '';
    renderStationTrack(true);
    renderStationStatus();
    refreshFeed();
  }
  if (focus) byId('station-track').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
}
function locateCurrentStation() {
  const button = byId('locate-station');
  gpsSuggestion = undefined;
  const finish = (suggestion, status) => {
    button.disabled = false;
    if (locationStatus !== 'gpsChecking') return;
    gpsSuggestion = suggestion;
    locationStatus = status;
    renderStationStatus();
  };
  locationStatus = 'gpsChecking';
  if (!navigator.geolocation) return finish(undefined,'gpsNoMatch');
  button.disabled = true;
  renderStationStatus();
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const nearby = nearbyStation(coords.latitude,coords.longitude,coords.accuracy);
    if (nearby && isBoardable(nearby.id)) finish(nearby);
    else finish(undefined,'gpsNoMatch');
  }, () => finish(undefined,'gpsNoMatch'), { timeout:7000, maximumAge:0, enableHighAccuracy:true });
}
export function setMobilityLanguage(next) {
  locale = next;
  for (const el of selectAll('[data-m]')) el.textContent = m(el.dataset.m);
  for (const el of selectAll('[data-m-placeholder]')) el.placeholder = m(el.dataset.mPlaceholder);
  for (const el of selectAll('[data-m-label]')) el.setAttribute('aria-label',m(el.dataset.mLabel));
  renderLine();
  renderTrip();
  renderCost();
  if (latestCivic) byId('civic-output').textContent = m(latestCivic);
  civicSummary();
  byId('journey-status').textContent = '';
}
export function activeMetroLine() { return active; }

function savedTrip() {
  const current = storage.get('trip');
  if (current) return current;
  const legacy = storage.get('commute-v2');
  if (!legacy) return null;
  const lookup = (name, fallback) => {
    const term = String(name ?? '').trim().toLowerCase();
    return [...stations].find(([,names]) => names.some(label => label.toLowerCase() === term))?.[0] ?? fallback;
  };
  return {
    from: lookup(legacy.station,lineStations().at(0)), to: lookup(legacy.exit,lineStations().at(-1)),
    origin: legacy.origin || '', destination: legacy.end || '',
    arrival: legacy.arrival || '', minutes: legacy.min || '', buffer: legacy.buffer || '10'
  };
}
function renderTrip() {
  const output = byId('journey-output');
  output.hidden = !selectedTrip;
  output.replaceChildren();
  if (!selectedTrip) return;
  const { from, to, origin, destination, legs, estimate, arrival, minutes, buffer } = selectedTrip;
  const first = address(from);
  const last = address(to);
  const endToEnd = mapsDirections(origin ? inPune(origin) : first, destination ? inPune(destination) : last, 'transit');
  output.append(node('h3', `${station(from)} → ${station(to)}`));
  const steps = node('ol');
  for (const { line: id, from: start, to: finish } of legs) {
    const row = node('li');
    const tag = node('span', line(id), 'leg-tag');
    tag.dataset.leg = id;
    row.append(tag, ` · ${station(start)} → ${station(finish)}`);
    steps.append(row);
  }
  output.append(steps, node('p', `${legs.length > 1 ? m('transfer') + ' ' : ''}${m('confirm')}`, 'small-note'));
  if (arrival && minutes !== '') {
    const [hours, mins] = arrival.split(':').map(Number);
    const remaining = hours * 60 + mins - Number(minutes) - Number(buffer);
    const clock = ((remaining % 1440) + 1440) % 1440;
    const date = new Date(Date.UTC(2020,0,1,Math.floor(clock / 60), clock % 60));
    const departure = new Intl.DateTimeFormat(uiLocale(), { hour:'numeric', minute:'2-digit', timeZone:'UTC' }).format(date);
    const early = remaining < 0 ? ` · ${Math.ceil(-remaining / 1440)} × ${m('previousDay')}` : '';
    output.append(node('p', `${m('leaveBy')}: ${departure}${early}. ${m('departureNote')}`));
  }
  if (estimate) {
    const minute = new Intl.NumberFormat(uiLocale()).format(Math.ceil(estimate.seconds / 60));
    output.append(node('p', `${m('estimated')} · ${minute} ${m('minutes')} · ${estimate.fare || m('fareMissing')}`));
  }
  const options = node('div', '', 'journey-links');
  options.append(link(m('whole'), endToEnd));
  if (origin) options.append(link(m('first'), mapsDirections(inPune(origin), first, 'walking')));
  if (destination) {
    options.append(...[['last','walking'],['bus','transit'],['road','driving']].map(
      ([label, mode]) => link(m(label), mapsDirections(last, inPune(destination), mode))
    ));
  }
  output.append(options);
  const actions = node('div', '', 'civic-actions');
  actions.append(quiet(m('save'), () => {
    const ok = storage.set('trip', { from, to, origin, destination, arrival, minutes, buffer });
    byId('saved-trip').hidden = !ok && !savedTrip();
    byId('journey-status').textContent = m(ok ? 'savedOk' : 'storageError');
  }), quiet(m('share'), async () => {
    try {
      await navigator.clipboard.writeText(endToEnd);
      byId('journey-status').textContent = m('copied');
    } catch {
      byId('journey-status').textContent = m('copyError');
    }
  }));
  if (savedTrip()) actions.append(quiet(m('forget'), () => {
    const ok = storage.remove('trip') && storage.remove('commute-v2');
    byId('saved-trip').hidden = !savedTrip();
    byId('journey-status').textContent = m(ok ? 'forgot' : 'storageError');
    renderTrip();
    byId('journey-output').focus();
  }));
  output.append(actions);
}
async function buildTrip() {
  routeRequest?.abort();
  const from = byId('board-station').value;
  const to = byId('leave-station').value;
  const origin = byId('journey-origin').value.trim();
  const destination = byId('journey-destination').value.trim();
  const legs = metroJourney(from, to);
  if (!legs.length) {
    selectedTrip = undefined;
    renderTrip();
    byId('journey-status').textContent = m('pickDifferent');
    return;
  }
  selectedTrip = { from, to, origin, destination, legs,
    arrival:byId('arrival').value, minutes:byId('trip-minutes').value, buffer:byId('trip-buffer').value
  };
  byId('journey-status').textContent = '';
  renderTrip();
  byId('journey-output').focus();
  const request = new AbortController();
  routeRequest = request;
  try {
    const response = await fetch('/api/journey', {
      method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ from, to, origin, destination, locale }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(16000)])
    });
    if (!response.ok) return;
    const { estimate } = await response.json();
    if (!request.signal.aborted && estimate && Number.isFinite(estimate.seconds) && selectedTrip) {
      selectedTrip.estimate = estimate;
      const focused = byId('journey-output').contains(document.activeElement) && byId('journey-output') !== document.activeElement;
      if (!focused) renderTrip();
    }
  } catch {}
}
function renderFeed() {
  const output = byId('feed-output');
  const id = byId('feed-station').value;
  if (!id) return;
  output.replaceChildren();
  const time = value => new Intl.DateTimeFormat(uiLocale(), { timeZone:'Asia/Kolkata', timeStyle:'short' }).format(Date.parse(value));
  const level = value => m(({low:'crowdLow',medium:'crowdMedium',high:'crowdHigh'})[value]);
  const crowd = feeds?.station === id ? feeds.crowd : null;
  const feeder = feeds?.station === id ? feeds.feeder : [];
  const summary = node('dl','','connection-status');
  const stat = (label,value) => {
    const el = node('div');
    el.append(node('dt',label),node('dd',value));
    return el;
  };
  summary.append(
    stat(m('crowdStatus'),crowd ? level(crowd.level) : m('unavailable')),
    stat(m('feederStatus'),feeder?.length ? new Intl.NumberFormat(uiLocale()).format(feeder.length) : m('unavailable'))
  );
  output.append(summary);
  if (crowd) output.append(node('p', `${m('updated')} ${time(crowd.observedAt)} · ${crowd.source}`,'connection-small'));
  if (crowd?.forecast) {
    const count = crowd.forecast.sampleDays;
    const label = m(count ? 'crowdEstimate' : 'crowdNext');
    const sample = count ? ` · ${count} ${m('sampleDays')}` : '';
    output.append(node('p', `${label}: ${level(crowd.forecast.level)} · ${time(crowd.forecast.at)}${sample}`,'connection-small'));
  }
  for (const vehicle of feeder || []) {
    const row = node('p', `${m('feederVehicle')} ${vehicle.route} · ${m('updated')} ${time(vehicle.observedAt)} · ${vehicle.source} `,'connection-small');
    row.append(link(m('feederMap'), mapsSearch(`${vehicle.latitude},${vehicle.longitude}`)));
    output.append(row);
  }
  output.append(node('h4',m('stopHeading')));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Kolkata', dateStyle:'short' }).format();
  const stops = today >= '2026-11-14' && today <= '2027-05-13' ? (stationBusStops[id] || []) : [];
  if (stops.length) {
    const list = node('ul','','connection-list');
    const distance = value => new Intl.NumberFormat(uiLocale(),{ style:'unit', unit:'meter', unitDisplay:'short' }).format(value);
    for (const [name, meters, latitude, longitude, routes, total] of stops) {
      const li = node('li');
      const head = node('div','','connection-stop');
      head.append(node('strong',name),node('span',distance(meters)));
      const codes = node('div','','connection-routes');
      codes.setAttribute('aria-label',m('stopRoutes'));
      codes.append(...routes.map(route => node('span',route)));
      if (total > routes.length) codes.append(node('small',`+${total - routes.length} ${m('moreRoutes')}`));
      const map = link('↗',mapsSearch(`${latitude},${longitude}`));
      map.className = 'connection-map';
      map.setAttribute('aria-label', `${name} · Google Maps`);
      li.append(head,codes,map);
      list.append(li);
    }
    output.append(list,node('p',m('scheduleSource'),'connection-small'));
  } else output.append(node('p',m('stopUnavailable'),'connection-small'));
  const tools = node('div','','connection-actions');
  tools.append(link(m('liveSource'),'https://play.google.com/store/apps/details?id=in.chartr.pmpml'));
  if (!stops.length) tools.append(link(m('nearBus'),mapsSearch(`bus stops near ${address(id)}`)));
  output.append(tools);
  const recorded = storage.get('crowd-v2');
  byId('crowd-local').textContent = recorded && (!recorded.station || recorded.station === id) && Number.isFinite(Date.parse(recorded.at))
    ? `${m('yourLog')}: ${level(recorded.level)} · ${new Intl.DateTimeFormat(uiLocale(), { timeZone:'Asia/Kolkata', dateStyle:'medium',timeStyle:'short' }).format(Date.parse(recorded.at))}`
    : '';

}
async function refreshFeed() {
  feedRequest?.abort();
  clearTimeout(feedTimer);
  const id = byId('feed-station').value;
  if (!id) return;
  const request = new AbortController();
  feedRequest = request;
  renderFeed();
  try {
    const response = await fetch(`/api/mobility?station=${encodeURIComponent(id)}`, {
      signal:AbortSignal.any([request.signal, AbortSignal.timeout(8500)])
    });
    if (request.signal.aborted) return;
    const next = response.ok ? await response.json() : undefined;
    if (!request.signal.aborted) feeds = next;
  } catch {
    if (!request.signal.aborted) feeds = undefined;
  } finally {
    if (!request.signal.aborted) {
      renderFeed();
      if (feeds?.configured !== false) feedTimer = setTimeout(refreshFeed, 45000);
    }
  }
}
function renderCost() {
  if (!latestCost) return;
  const { usual, alternative, trips } = latestCost;
  const baseline = Math.round(usual * 100) * trips / 100;
  const revised = Math.round(alternative * 100) * trips / 100;
  const delta = baseline - revised;
  byId('cost-output').textContent = [
    delta === 0 ? m('same') : `${m(delta > 0 ? 'less' : 'more')}: ${money(Math.abs(delta))}`,
    `${m('usualMonth')}: ${money(baseline)}`, `${m('newMonth')}: ${money(revised)}`
  ].join(' · ');
}

function civicLogs() {
  const legacy = storage.get('civic-v2',[]).map(({ category, note, at }) => ({issue:category,note,timestamp:at}));
  return [...legacy,...storage.get('issues',[])];
}
function civicSummary() {
  const counts = new Map();
  for (const item of civicLogs()) counts.set(item.issue,(counts.get(item.issue) ?? 0) + 1);
  const labels = { lift:'issueLift', access:'issueLift', sign:'issueSign', connection:'issueBus', feeder:'issueBus', pedestrian:'issueWalk', crowd:'issueCrowd', safety:'issueSafety', ticket:'issueTicket' };
  const entries = [...counts].map(([kind,count]) => `${m(labels[kind]) || kind}: ${count}`);
  byId('civic-summary').textContent = entries.length ? `${m('reportCount')} · ${entries.join(' · ')}` : '';
}

export function initMobility(nextLocale) {
  setMobilityLanguage(nextLocale);
  byId('locate-station').addEventListener('click', locateCurrentStation);
  byId('confirm-station').addEventListener('click', () => {
    if (gpsSuggestion) pinStation(gpsSuggestion.id, { focus:true });
  });
  byId('clear-station').addEventListener('click', () => {
    currentStation = null;
    gpsSuggestion = undefined;
    locationStatus = undefined;
    storage.remove('current-station');
    renderStationTrack(false);
    renderStationStatus();
    byId('locate-station').focus({ preventScroll:true });
  });
  byId('saved-trip').hidden = !savedTrip();
  for (const el of selectAll('[data-line-choice]')) el.addEventListener('click', () => {
    if (active === el.dataset.lineChoice) return;
    active = el.dataset.lineChoice;
    gpsSuggestion = undefined;
    locationStatus = undefined;
    storage.set('line',active);
    renderLine({ reset:true, animate:true });
  });
  byId('journey-form').addEventListener('submit', event => { event.preventDefault(); buildTrip(); });
  byId('saved-trip').addEventListener('click', () => {
    const trip = savedTrip();
    if (!trip || !metroJourney(trip.from,trip.to).length) return;
    byId('board-station').value = trip.from;
    byId('leave-station').value = trip.to;
    byId('journey-origin').value = trip.origin;
    byId('journey-destination').value = trip.destination;
    byId('arrival').value = trip.arrival || '';
    byId('trip-minutes').value = trip.minutes ?? '';
    byId('trip-buffer').value = trip.buffer ?? '10';
    buildTrip();
  });
  byId('feed-station').addEventListener('change', refreshFeed);
  refreshFeed();
  byId('store-crowd').addEventListener('click', () => {
    const saved = storage.set('crowd-v2', { level:byId('crowd-observation').value, station:byId('feed-station').value, at:new Date().toISOString() });
    if (saved) renderFeed();
    else byId('crowd-local').textContent = m('storageError');
  });
  byId('cost-form').addEventListener('submit', event => {
    event.preventDefault();
    const [usual,alternative,trips] = ['cost-current','cost-new','cost-trips'].map(id=>byId(id).valueAsNumber);
    if (![usual,alternative,trips].every(Number.isFinite) || !Number.isInteger(trips)) {
      latestCost = undefined;
      byId('cost-output').textContent = m('compareMissing');
      return;
    }
    latestCost = { usual,alternative,trips };
    renderCost();
  });
  byId('civic-form').addEventListener('submit', event => {
    event.preventDefault();
    const logs = storage.get('issues',[]);
    const issue = { station:byId('feed-station').value, line:active, issue:byId('civic-issue').value, note:byId('issue-note').value.trim(), timestamp:new Date().toISOString() };
    latestCivic = storage.set('issues',[...logs,issue].slice(-200)) ? 'logged' : 'storageError';
    byId('civic-output').textContent = m(latestCivic);
    if (latestCivic === 'logged') byId('issue-note').value = '';
    civicSummary();
  });
  byId('export-issues').addEventListener('click', () => {
    const logs = civicLogs();
    if (!logs.length) {
      latestCivic = 'noLogs';
      byId('civic-output').textContent = m(latestCivic);
      return;
    }
    const columns = ['station','line','issue','note','timestamp'];
    const cell = value => {
      const text = String(value ?? '');
      const safe = /^[\s]*[=+@-]|^[\t\r]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"','""') + '"';
    };
    const csv = [columns.join(','),...logs.map(entry=>columns.map(key=>cell(entry[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const download = node('a');
    Object.assign(download,{href:url,download:'vaatsathi-station-issues.csv'});
    download.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
}
