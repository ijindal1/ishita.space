-- Data stays in the private D1 account. One row per page opening, no user ID.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  opened INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen INTEGER NOT NULL DEFAULT (unixepoch()),
  source TEXT NOT NULL,
  qa INTEGER NOT NULL DEFAULT 0,
  ready INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  entry TEXT NOT NULL DEFAULT 'none',
  seconds INTEGER NOT NULL DEFAULT 0,
  lenses INTEGER NOT NULL DEFAULT 0,
  spotted INTEGER NOT NULL DEFAULT 0,
  photos INTEGER NOT NULL DEFAULT 0,
  night INTEGER NOT NULL DEFAULT 0,
  balloon INTEGER NOT NULL DEFAULT 0,
  river INTEGER NOT NULL DEFAULT 0,
  crossing INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sessions_opened ON sessions(opened);
-- All reader views exclude test runs and never return a session key.
CREATE VIEW IF NOT EXISTS play_counts AS
  SELECT opened,last_seen,source,ready,failed,entry,
    (entry!='none') AS started,(seconds>=60) AS engaged,seconds,
    (lenses>0) AS binoculars,lenses,spotted,(photos>0) AS photographer,photos,
    night,balloon,river,crossing FROM sessions WHERE qa=0;
CREATE VIEW IF NOT EXISTS overview AS
  WITH periods(label,first_second) AS (VALUES
    ('Last hour',unixepoch()-3600),('Last 24 hours',unixepoch()-86400),
    ('Last 7 days',unixepoch()-604800),('Last 30 days',unixepoch()-2592000),('All time',0))
  SELECT label AS period,count(p.opened) AS visits,coalesce(sum(ready),0) AS loaded,
    coalesce(sum(started),0) AS starts,coalesce(sum(engaged),0) AS played_60s,
    round(100.0*sum(engaged)/count(p.opened),1) AS pct_visits_60s,
    round(100.0*sum(engaged)/sum(started),1) AS pct_starts_60s,
    round(avg(CASE WHEN started THEN seconds END),1) AS avg_play_sec,
    coalesce(sum(binoculars),0) AS used_binoculars,coalesce(sum(spotted),0) AS spotted_animal,
    coalesce(sum(photos),0) AS photos,coalesce(sum(night),0) AS night_drives,
    coalesce(sum(balloon),0) AS balloons,coalesce(sum(river),0) AS river_visits,
    coalesce(sum(crossing),0) AS saw_crossing,coalesce(sum(failed),0) AS errors
  FROM periods LEFT JOIN play_counts p ON p.opened >= first_second
  GROUP BY first_second,label ORDER BY first_second DESC;
CREATE VIEW IF NOT EXISTS by_source AS
  SELECT source,count(*) AS visits, sum(ready) AS loaded, sum(started) AS starts,
    sum(engaged) AS played_60s,round(100.0*sum(engaged)/count(*),1) AS pct_visits_60s,
    round(100.0*sum(engaged)/sum(started),1) AS pct_starts_60s,
    round(avg(CASE WHEN started THEN seconds END),1) AS avg_play_sec,
    sum(binoculars) AS used_binoculars,sum(spotted) AS spotted_animal,sum(photos) AS photos,
    sum(night) AS night_drives,sum(balloon) AS balloons,sum(river) AS river_visits,sum(crossing) AS saw_crossing
  FROM play_counts GROUP BY source ORDER BY starts DESC,visits DESC;
CREATE VIEW IF NOT EXISTS by_day AS
  SELECT date(opened,'unixepoch') AS date_utc, count(*) AS visits,sum(ready) AS loaded,
    sum(started) AS starts,sum(entry='begin') AS begin_button,sum(entry='resume') AS resumed,
    sum(engaged) AS played_60s,round(100.0*sum(engaged)/count(*),1) AS pct_visits_60s,
    round(100.0*sum(engaged)/sum(started),1) AS pct_starts_60s,
    round(avg(CASE WHEN started THEN seconds END),1) AS avg_play_sec,
    sum(binoculars) AS used_binoculars,sum(lenses) AS lens_raises,sum(spotted) AS spotted_animal,
    sum(photographer) AS photographers,sum(photos) AS photos,sum(night) AS night_drives,
    sum(balloon) AS balloons,sum(river) AS river_visits,sum(crossing) AS saw_crossing,
    sum(failed) AS errors
  FROM play_counts GROUP BY date_utc ORDER BY date_utc DESC;
CREATE VIEW IF NOT EXISTS recent_safaris AS
  SELECT datetime(opened,'unixepoch') AS opened_utc, source, entry, seconds AS play_sec,
    engaged AS played_60s,lenses AS lens_raises,spotted AS spotted_animal, photos, night,
    balloon,river,crossing FROM play_counts WHERE started=1 ORDER BY opened DESC LIMIT 100;
