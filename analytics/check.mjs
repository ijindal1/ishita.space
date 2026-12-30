import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/mara/visit.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./001_safari.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./002_dashboard.sql',import.meta.url),'utf8'));
const scorecard=(period='All time')=>Object.fromEntries(
  db.prepare('SELECT * FROM dashboard').all().map(row=>[row.metric,row[period]]));
const empty=scorecard();
assert.equal(Object.keys(empty).length,16);
assert.equal(empty['Game page visits'],'0');
assert.equal(empty['Starts / visits'],'—');
assert.equal(empty['60 sec / visits'],'—');
assert.equal(empty['60 sec / starts'],'—');
assert.equal(empty['Avg. play per start (m:ss)'],'—');
const env = { MARA: {prepare(sql) { return { bind(...params) {
  return {run:()=>db.prepare(sql).run(...params)};
} }; }}};
const value = {id:crypto.randomUUID(), v:1, source:'YC', qa:0, ready:0,failed:0,
  entry:'none',seconds:0,lenses:0,spotted:0,photos:0,night:0,balloon:0,river:0,crossing:0};
const report=()=>db.prepare("SELECT * FROM overview WHERE period = 'All time'").get();
const send=async (payload, expected=204, headers={}, method='POST')=>{
  const request=new Request('https://ishita.space/api/mara/visit',{
    method,headers:{Origin:'https://ishita.space','Content-Type':'application/json',...headers},
    body:method==='GET'?undefined:typeof payload==='string'?payload:JSON.stringify({...value,...payload})
  });
  const response=await onRequest({request,env});
  assert.equal(response.status,expected);
  if (expected===204) assert.equal(response.headers.get('X-Mara-River-Entries'),'1');
  if (expected===204) assert.equal(response.headers.get('X-Mara-Hunt-Entry'),'1');
  if (expected===204) assert.equal(response.headers.get('X-Mara-Elephant-Entry'),'1');
  if (expected===204) assert.equal(response.headers.get('X-Mara-Wildlife-Entry'),'1');
  assert.equal(await response.text(),'');
};
await send({},405,{},'GET');
await send({},403,{Origin:'https://other.example'});
await send({},403,{'Sec-Fetch-Site':'cross-site'});
await send({},415,{'Content-Type':'text/plain'});
await send('a'.repeat(1025),413);
await send('[invalid',400);
for(const bad of [{id:'X'}, {entry:'bogus'},{source:'full-referrer'}, {photos:1}, {lenses:-1},
  {photos:10000}, {seconds:1.5}, {title:'something'}, {entry:'begin'},
  {qa:'true'}, {ready:1,entry:'begin',crossing:1},{ready:1,entry:'scene',spotted:1},
  {ready:1,entry:'wildlife',moment:'private'},{ready:1,entry:'wildlife',hash:'#cubs'},
  {ready:1,entry:'elephants',angle:0},{ready:1,entry:'elephants#elephants=private'},
  {ready:1,entry:'river-link#river=private'},{ready:1,entry:'river-photo',hash:'#river=private'}]) await send(bad,400);
for(const h of [{'DNT':'1'},{'Sec-GPC':'1'},{'User-Agent':'HeadlessChrome'},{'User-Agent':'LinkedInBot'}]) await send({},204,h);
assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n,0);
const started={ready:1,entry:'begin',seconds:59,photos:2,lenses:3,spotted:1,river:1,balloon:1};
await send({ ...started,qa:1,id:crypto.randomUUID() });
assert.equal(report().visits,0);
await send({});
assert.equal(report().visits,1);
assert.equal(report().starts,0);
await send(started);
assert.equal(report().played_60s,0);
await send({...started,seconds:60,crossing:1,night:1});
await send(started);
await send({ready:1});
await send({ready:1,entry:'scene',source:'Other',seconds:5000});
await send({...started,seconds:5000,qa:1});
const last=report();
assert.equal(last.played_60s,1);
assert.equal(last.avg_play_sec,60);
assert.equal(last.photos,2);
assert.equal(last.saw_crossing,1);
assert.equal(last.night_drives,1);
assert.equal(last.used_binoculars,1);
assert.equal(last.starts,1);
await send({id:crypto.randomUUID(),source:'Direct / unknown',ready:1});
await send({id:crypto.randomUUID(),source:'X',ready:1,entry:'resume',seconds:30});
assert.equal(report().pct_visits_60s,33.3);
assert.equal(report().pct_starts_60s,50);
assert.equal(report().avg_play_sec,45);
assert.equal(db.prepare('SELECT * FROM by_source').all().length,3);
assert.equal(db.prepare('SELECT * FROM recent_safaris').all().length,2);
assert.equal(db.prepare('SELECT * FROM by_day').get().visits,3);
assert.deepEqual(scorecard(),{
  'Game page visits':'3','Game loaded':'3','Safaris started':'2','Starts / visits':'66.7%',
  'Played at least 60 sec':'1','60 sec / visits':'33.3%','60 sec / starts':'50.0%',
  'Avg. play per start (m:ss)':'0:45','Used binoculars':'1','Focused on an animal':'1',
  'Photos taken (total)':'2','Night drive':'1','Balloon ride':'1','Visited the river':'1',
  'Saw the crossing':'1','Reported game error':'0'
});
db.exec("UPDATE sessions SET opened=unixepoch()-7200 WHERE source='X'");
assert.equal(scorecard('Last hour')['60 sec / starts'],'100.0%');
assert.equal(scorecard('Last hour')['Avg. play per start (m:ss)'],'1:00');
assert.equal(scorecard('Last 24h')['60 sec / starts'],'50.0%');
db.exec("UPDATE sessions SET opened=unixepoch()-86400*31 WHERE entry='begin'");
assert.equal(scorecard('Last 30d')['Played at least 60 sec'],'0');
assert.equal(scorecard('Last 7d')['60 sec / starts'],'0.0%');
assert.equal(scorecard()['Played at least 60 sec'],'1');
for(const entry of ['river-photo','river-link']){
  const river={id:crypto.randomUUID(),entry,ready:1,river:1,crossing:1,photos:1};
  await send({...river,qa:1,id:crypto.randomUUID()});
  await send(river);
  await send(river);
  await send({...river,entry:'scene',photos:0});
  const row=db.prepare('SELECT count(*) AS n, sum(photos) AS photos, sum(crossing) AS saw FROM play_counts WHERE entry=?').get(entry);
  assert.equal(row.n,1);assert.equal(row.photos,1);assert.equal(row.saw,1);
}
assert.equal(report().starts,4);
assert.equal(report().photos,4);
assert.equal(report().saw_crossing,3);
await send({entry:'hunt',ready:1,qa:1,id:crypto.randomUUID()});
assert.equal(report().starts,4);
await send({entry:'hunt',ready:1,id:crypto.randomUUID()});
assert.equal(report().starts,5);
await send({entry:'elephants',ready:1,qa:1,id:crypto.randomUUID()});
assert.equal(report().starts,5);
const herd={entry:'elephants',ready:1,id:crypto.randomUUID()};
await send(herd);await send(herd);
assert.equal(report().starts,6);
await send({entry:'wildlife',ready:1,qa:1,id:crypto.randomUUID()});
assert.equal(report().starts,6);
const wildlife={entry:'wildlife',ready:1,id:crypto.randomUUID()};
await send(wildlife);await send(wildlife);await send({...wildlife,entry:'elephants'});
assert.equal(report().starts,7);
assert.equal(db.prepare("SELECT count(*) AS n FROM play_counts WHERE entry='wildlife'").get().n,1);
assert.equal(report().saw_crossing,3);
assert.equal(report().photos,4);
console.log('PASS: validation, privacy opt-outs, retries, late events, QA, duration, engagement, sources, activities and summary views.');
