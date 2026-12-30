# Safari analytics

The Masai Mara web game posts cumulative counts to a single same-origin Pages Function. The browser generates a random key per page opening and never persists it. The function updates one row in a private D1 database. Retries and late packets cannot inflate the counters. No public route reads the data. The game works when requests are blocked. Cloudflare can still log network requests as part of normal hosting.

## Read the reports

In the Cloudflare account that owns the ishita-space Pages project, open D1 SQLite Database, masai-mara-gameplay, then Studio. Select **dashboard**. Use **Refresh** for new counts. The columns cover rolling time windows and all recorded visits. Select **by_source** for attribution, **by_day** for UTC dates or **recent_safaris** for the latest 100 starts. All of these views exclude marked tests. The underlying sessions table includes tests.

The same reports are available through Console.

```sql
SELECT * FROM dashboard;
SELECT * FROM overview;
SELECT * FROM by_source;
SELECT * FROM by_day LIMIT 30;
SELECT * FROM recent_safaris LIMIT 20;
```

A visit is a page opening that reported in. Each reload counts separately. Loaded means the first frame rendered. Starts include the gate, the interactive preview destinations, other entry points and resumed trips. The clock runs during visible gameplay, excluding dialogs, long frame stalls and idle time beyond three minutes. A close can lose a final partial interval. The two percentages use all visits and started safaris respectively. A blank rate means there is no denominator. Time windows use the opening time. Days in D1 use UTC.

Night drives, balloon rides and river visits count sessions. Saw crossing means a live animal was moving through the river inside the view. A photo counts once per shutter result. A focused animal through binoculars counts separately from opening the binoculars.

The first interactive frame determines the entry. `hunt` means the player interacted with the lioness encounter. `elephants` means they selected the herd on the opening screen or interacted with a direct link or shared view of the pair. `wildlife` groups direct links to the other wildlife replays without identifying the animal. `river-photo` means the opening-screen crossing. `river-link` means the player interacted with a restored crossing. A link left open without any input leaves the visit unstarted. Selecting a replay later keeps the original entry. The browser falls back to `scene` if the function has not confirmed support for these categories before the first play frame. The counters never receive the link, camera angles, replay time or images. Link copies are not counted. To see total activity during visits that started through these routes, run

```sql
SELECT entry, count(*) AS starts, sum(photographer) AS photographers,
       sum(photos) AS photos, sum(crossing) AS saw_crossing
FROM play_counts WHERE entry IN ('river-photo','river-link','hunt','elephants','wildlife') GROUP BY entry;
```

A known source tag takes priority over the immediate referrer. Visitors who open X, then YC, then the game will usually register as YC or direct/unknown. Do not add the visits from the website traffic report to these totals. Private browsing, network interruptions, blockers and privacy preferences can prevent reporting. These are browser reports, not a census of unique people.

## Deploy and verify

Run `node analytics/check.mjs` with Node 24 or newer. Apply the SQL files in numeric order when provisioning a new database. Keep the MARA binding in wrangler.toml and deploy the existing site and functions together from this repository root. For a future local Pages test run `wrangler d1 execute masai-mara-gameplay --local --file analytics/001_safari.sql` and then repeat with `analytics/002_dashboard.sql` before running `wrangler pages dev dist`. Use `/masai-mara/?mara_check=1` for all verification. Keep the site's original content alongside the game and compare the build with production before publishing.
