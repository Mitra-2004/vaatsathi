# VaatSathi

VaatSathi is a mobile-first trip assistant for Pune Metro's Maan–Hinjawadi–Shivajinagar corridor (Pink Line 3). It helps first-time riders read signs, ask questions in Marathi, Hindi or English, and plan the trip from the metro to their destination.

**Track** · Civic and Community Tools (Accessibility, Local languages)

**Team** · Ved Khairnar (Lead), Yugraj Mangate, Rajesh Kakade, Gaurav Ghanwat

## What a rider can do

- Add a sign, exit board or route map and ask a typed or recorded question. Gemini interprets the media and gives one short next step, with a read-aloud button.
- Enter a station, exit and destination or share GPS from outside the exit. Compare walking, bus/transit and road directions for an auto. The Routes API can return travel times, distances and available transit details from a rider-confirmed exit position.
- Ask for a step-free route. The app points riders to station staff for confirmation of the exit.
- Try the illustrated practice sign in all three languages. The sample answer is labelled and works without API credentials.

Station reference: [PMRDA Line 3](https://www.pmrda.gov.in/en/pune-metro-line-3/) and its November 2026 corridor map. The app contains a selection of station names. Riders should check service status, station exits and the map pin. A road estimate represents driving time. Feeder routes and auto availability depend on local coverage and conditions.

## Run locally

Requires Node.js 22 or newer.

```bash
npm ci
npm start
```

Open `http://localhost:8080/`. The practice sign and Maps directions links work without keys. For live help, copy `.env.example` to `.env`, set the keys there, and run:

```bash
node --env-file=.env server.mjs
```

| Secret | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini photo and voice input, answer generation and speech output, and Google Maps grounding. Maps grounding requires project and region support. |
| `GOOGLE_ROUTES_API_KEY` | Optional server-side key for Google Maps Platform Routes API. Enable the Routes API and billing to return distance, travel time and available transit details. |

Browser microphone access and location use localhost or HTTPS. Local voice playback in practice mode depends on a browser voice for the chosen language. Live photo, recording and selected GPS location are sent to Google for processing. The app does not store those inputs.

## Google AI Studio and Cloud Run

In [Google AI Studio Build](https://aistudio.google.com/apps), open the add-files menu, choose **Import from GitHub**, and select this repository. The app uses a server-side `GEMINI_API_KEY` and requests camera, microphone and geolocation capabilities in the preview metadata. Use the Cloud Run deployment option and verify the resulting public URL in a signed-out window.

You can also deploy the Node.js server from its Dockerfile. In an existing Google Cloud project where Cloud Run, Cloud Build, Artifact Registry and Secret Manager are enabled, create a Secret Manager secret named `vaatsathi-gemini` and grant the Cloud Run runtime service account access to that secret. Deploy from the repository root.

```bash
gcloud run deploy vaatsathi --source . --region asia-south1 \
  --allow-unauthenticated --set-secrets GEMINI_API_KEY=vaatsathi-gemini:latest \
  --max-instances 2
```

For in-app route estimates, add `GOOGLE_ROUTES_API_KEY` as a separate runtime secret. Review the Google Cloud billing and Gemini quota settings for the public judging period.

## Demo walkthrough

1. Switch to Marathi, choose **Use sample sign**, and read or listen to the lift instruction.
2. With Gemini connected, upload a different sign or map and record a question. Check that the answer describes the actual image and uses the selected language.
3. Open **Plan last mile**, enter an exit and destination, choose a transport mode and follow the link. Select **I need a step-free route** to see how the guidance changes.
4. For a live exit test, share location outdoors at the exit, confirm that you are there, and compare Maps results. In-app time and distance require the optional Routes API key and a GPS accuracy of 40 metres or better.

## Implementation

A single Node.js service serves the responsive, keyboard-accessible web app and the Gemini/Maps endpoints. The photo is resized in the browser and recorded audio is converted to WAV. The sign flow uses Gemini's structured output. The last-mile flow sends English queries to Google Maps grounding, immediately lists source links beside grounded text, and gives the rider a local-language next step. Missing route estimates fall back to standard Google Maps directions links.

- [Gemini Maps grounding](https://ai.google.dev/gemini-api/docs/maps-grounding)
- [Gemini speech generation](https://ai.google.dev/gemini-api/docs/speech-generation)
- [Google Maps Routes API](https://developers.google.com/maps/documentation/routes/compute_route_directions)

## VaatSathi 2.0

VaatSathi 2.0 brings the tools for a repeat commute into the same interface as the sign assistant. Riders can put together a first mile, schematic metro itinerary and last mile, compare two out-of-pocket costs, save a trip, copy a shareable Google Maps link and collect a local CSV of station issues. The Purple, Blue and Pink views use station lists from Maha Metro and PMRDA. Verify current service, station access and interchange signage with the operator.

The route on the station schematic selects corridors and the District Court interchange. The full-trip Google Maps link and optional transit estimate independently use the origin and destination. Their results can propose a different route. A fare is shown only when Google returns it. Apli PMPML handles its own live bus tracking.

### Optional live data

Set `VAATSATHI_CROWD_FEED_URL` and `VAATSATHI_FEEDER_FEED_URL` to authorized HTTPS JSON feeds or approved adapters. The service also supports optional bearer tokens in the corresponding `*_TOKEN` values. The app has no direct integration with Apli PMPML's tracking service. A publicly available site or app alone does not establish permission to scrape or reuse the underlying feed.

The service expects `{"records":[...]}` with these fields:

| Feed | JSON record | Freshness |
| --- | --- | --- |
| Crowd | `station`, `level` (`low`, `medium`, `high`), `observedAt` (ISO timestamp), `source`, optional `forecast: { level, at }` | Current observation within 10 minutes, upstream forecast within the next hour. |
| Feeder | `station`, `route`, `latitude`, `longitude`, `observedAt` (ISO timestamp), `source` | Vehicle position within 3 minutes. |

Use station IDs from `public/network.mjs`. With a current station observation and at least five comparable days from the same source, a missing operator forecast can be replaced with a clearly labeled historical crowd estimate for 30 minutes ahead. It uses each comparable day's latest observation in the same Pune half-hour slot and weekday/weekend category, drawn from the previous 42 days. Old vehicle locations and insufficient sample sizes are hidden. JSON used for development or tests does not appear in the public feature.

### Testing

```bash
npm test
```

Integration tests use mocked Google and operator responses. Real-service verification needs the corresponding credentials and approved endpoints.

### Station board and nearby bus data

The station board shows the complete PCMC–Swargate, Vanaz–Ramwadi and Maan–District Court corridors. Future extensions are outside these corridor endpoints. Stations whose opening still needs confirmation are shown on the board and left out of boarding selections.

- **Station map and GPS.** Approximate location points come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [bharatlas](https://bharatlas.com/view/urban_rail_stations) under ODbL 1.0. The [Balewadi High Street](https://www.wikidata.org/wiki/Q142010465) and [Balewadi Phata](https://www.wikidata.org/wiki/Q142018889) coordinates come from Wikidata under CC0. The resulting station-coordinate extract is included in `public/station-data.mjs` under ODbL 1.0. GPS is matched locally to an approximate station point and the commuter explicitly confirms the selection.
- **Nearby bus stops.** The board shows up to three distinct stops within 900 m of the mapped metro point from [Reclaim.CITY's Pune schedule snapshot](https://github.com/reclaimchennai/India_GTFS/blob/main/maharashtra/pune/bus.zip) (feed validity 14 Nov 2026–13 May 2027), originally from [croyla/pmpml-gtfs](https://github.com/croyla/pmpml-gtfs) (MIT-0). The displayed distance is straight-line. Route numbers are scheduled services from that snapshot and are not real-time arrivals or recommendations about road crossings. Live vehicle positions, if configured, continue to come from the separate operator feed.
- **Opening animation.** The intro plays once per browser session and can be replayed using **Replay intro** or `/?intro=1`. It is skipped when the device requests reduced motion.

## License

Original VaatSathi code, documentation and design are available under the [MIT License](LICENSE). Third-party data, maps, software, assets and services are subject to their respective licenses and terms. See [Station board and nearby bus data](#station-board-and-nearby-bus-data) for data sources and attributions.

## VaatSathi 3.0 standalone upgrade

Open **Metro Hub 3.0** from the home page. The station board, sample sign, multilingual Gemini camera and voice assistant, GPS station confirmation, Maps links, PMPML stop references and existing commute tools are included in the same app.

| Area | What is available |
| --- | --- |
| Route copilot | Deadline, spend, step-free and crowd preferences, first/last-mile inputs, evaluated departures and per-leg reasons. Missed-train recovery uses the next modeled headway. A closed corridor adds surface-transfer options where coordinates and an alternative rail leg are available. |
| Network and crowd | Interactive map, 15-minute crowd decay, time-band heatmap, rider confidence and source labels. Fresh authorized feeds can provide delays, occupancy, departures, exits and access. Coach values without a feed are shown in simulation only. |
| Safety | Verified contact links, station-level hazard map, accessibility assistance tips and incident review priority. Incidents are kept out of public views. App submissions do not dispatch authorities. |
| Community | Searchable lost and found, station feedback, events, and opt-in buddy matching by station, travel window and interests. Filter or hide posts locally. The shared board uses a moderator queue. Buddy results do not share phone numbers, precise location or chat. |
| Offline and preferences | Service-worker shell after the first online visit, local saved trip, opt-in sharing link without addresses, and a preferred step-free profile. Network services still require connectivity. The first-rider guide and the original assistant support English, Hindi and Marathi. New hub controls are primarily English. |
| Demo | In-tab morning peak, delay, suspension, crowd and incident scenarios. Reset clears only simulation state. |

Rail times, headways and fares are modeled planning estimates. A cost strategy may be the same itinerary as the fastest strategy because the modeled metro path and fare are shared. Surface reroutes show approximate straight-line distances and Maps directions, with no derived travel time or fare. A rider-based crowd forecast extrapolates recent reports within a short window. Hour-of-day peaks without operator data run only inside the labeled simulation.

### Optional integrations

The original Google and individual crowd/feeder settings still work. Set `VAATSATHI_NETWORK_FEED_URL` and, when required, `VAATSATHI_NETWORK_FEED_TOKEN` to an approved HTTPS adapter. Configure them in the server runtime. The adapter can return:

```json
{
  "observedAt": "2026-12-05T08:30:00+05:30",
  "lines": [{"line":"purple","state":"delayed","delayMinutes":5}],
  "stations": [{
    "station":"pcmc",
    "crowd":65,
    "stepFree":true,
    "coaches":[{"label":"Coach 1","crowd":44}],
    "forecasts":[{"at":"2026-12-05T08:45:00+05:30","crowd":70}],
    "departures":[{"at":"2026-12-05T08:35:00+05:30","destination":"Swargate","line":"purple"}],
    "exits":[{"name":"Exit A","landmark":"Main road","state":"open","stepFree":true}]
  }]
}
```

The station heatmap checks for updates every 30 seconds while the tab is visible. It uses fresh network observations first, the configured crowd adapter next, and recent rider reports where neither feed covers the station. Future time bands show forecasts or estimates, and stations without readings show Unknown.

Operator labels assume you supplied an authorized operator adapter. Old or invalid records are dropped. Do not expose credentials to browser configuration. `/api/network` provides a bounded connection-status view without echoing the endpoint or keys.

For shared crowd reports on Vercel, connect a dedicated private Vercel Blob store and set
`VAATSATHI_CROWD_BLOB_ENABLED=1` in the production environment. Vercel supplies `BLOB_READ_WRITE_TOKEN`.
Riders opt in to sharing each report. The heatmap uses reports for up to 45 minutes, and the store
keeps one active observation per browser and station, with two minutes between updates.
Other community posts require the separately configured moderated store.

For shared submissions, provide `VAATSATHI_COMMUNITY_REDIS_URL`, `VAATSATHI_COMMUNITY_REDIS_TOKEN` and a dedicated randomly generated `VAATSATHI_COMMUNITY_MODERATOR_KEY` of at least 24 characters. The Redis REST endpoint must support `EVAL`. Use a dedicated datastore for the site. Shared records are bounded to 250 entries, visibility is filtered by age and status, and inactive storage keys expire in 31 days. Moderator credentials stay in the current tab memory and are never included in a share link. Browser-only mode is exercised without these secrets. A browser-held random owner token permits deletion of the rider’s own shared entry. Shared mode is designed for a supervised pilot and lacks identity verification or comprehensive abuse detection.

### Architecture

```mermaid
flowchart TD
  Browser["VaatSathi interface and offline cache"] --> Server["Node server"]
  Browser --> Engine["Route and crowd engine"]
  Server --> Google["Gemini and Maps"]
  Server --> Feeds["Authorized feed adapters"]
  Server --> Store["Optional shared moderation store"]
```

### Verify and demonstrate

1. Run `npm test`, then `npm start`.
2. In Metro Hub, select **Simulate morning peak**, set the simulated corridor to Blue and add two delays. The deadline warning updates immediately. Suspend the corridor to see a surface-transfer alternative where available.
3. Select a station, trigger crowding and inspect the heatmap and simulated coaches. Add an incident and inspect its priority in the local queue. Reset the simulation to return to source-labeled data.
4. Run the practice-sign flow in Marathi, Hindi or English. Use a real sign and audio only when the Gemini service is configured and tested.
5. Save a journey, reload offline after the first online load, and restore the trip. Try local community search and buddy matching. On a connected pilot environment, review a shared post with moderator access.
6. Deploy the included Dockerfile to Cloud Run using the existing instructions above. Use platform secrets for network and moderation credentials. Verify `/api/status`, `/api/network`, `/api/community` and the browser flows on the actual deployment.

For mocked feed failure and freshness scenarios, see [transit feed failure review](docs/feed-failure-review.md).

For manual browser permission failure scenarios, see [permission denial review](docs/permission-denial-review.md).

## Location permission regression

Manually test location access with permission denied, permission granted but low accuracy, and a confirmed accurate exit location. Check that the fallback directions remain available and that the app does not represent a low-accuracy fix as an exact exit. These are proposed checks, not verified results.
