-- Read-only scorecard for D1 Studio. Use the same rolling windows, privacy
-- filters and denominators as overview. The other views keep numeric types.
CREATE VIEW IF NOT EXISTS dashboard AS
WITH labels(n,metric) AS (VALUES
  (1,'Game page visits'),
  (2,'Game loaded'),
  (3,'Safaris started'),
  (4,'Starts / visits'),
  (5,'Played at least 60 sec'),
  (6,'60 sec / visits'),
  (7,'60 sec / starts'),
  (8,'Avg. play per start (m:ss)'),
  (9,'Used binoculars'),
  (10,'Focused on an animal'),
  (11,'Photos taken (total)'),
  (12,'Night drive'),
  (13,'Balloon ride'),
  (14,'Visited the river'),
  (15,'Saw the crossing'),
  (16,'Reported game error')
), cells AS (
  SELECT n,metric,period, COALESCE(CAST(CASE n
    WHEN 1 THEN visits
    WHEN 2 THEN loaded
    WHEN 3 THEN starts
    WHEN 4 THEN CASE WHEN visits>0 THEN printf('%.1f%%', 100.0*starts/visits) END
    WHEN 5 THEN played_60s
    WHEN 6 THEN CASE WHEN visits>0 THEN printf('%.1f%%', pct_visits_60s) END
    WHEN 7 THEN CASE WHEN starts>0 THEN printf('%.1f%%', pct_starts_60s) END
    WHEN 8 THEN CASE WHEN starts>0 THEN printf('%d:%02d',CAST(round(avg_play_sec) AS INTEGER)/60,
                                                   CAST(round(avg_play_sec) AS INTEGER)%60) END
    WHEN 9 THEN used_binoculars
    WHEN 10 THEN spotted_animal
    WHEN 11 THEN photos
    WHEN 12 THEN night_drives
    WHEN 13 THEN balloons
    WHEN 14 THEN river_visits
    WHEN 15 THEN saw_crossing
    WHEN 16 THEN errors
  END AS TEXT),'—') AS display FROM overview CROSS JOIN labels
)
SELECT metric,
  max(CASE period WHEN 'Last hour' THEN display END) AS "Last hour",
  max(CASE period WHEN 'Last 24 hours' THEN display END) AS "Last 24h",
  max(CASE period WHEN 'Last 7 days' THEN display END) AS "Last 7d",
  max(CASE period WHEN 'Last 30 days' THEN display END) AS "Last 30d",
  max(CASE period WHEN 'All time' THEN display END) AS "All time"
FROM cells GROUP BY n,metric ORDER BY n;
