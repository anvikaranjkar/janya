'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {clock,section}=require('./usage-core.js');
const {createHandler,merge}=require('./api/usage.js');
const {build,markdown}=require('./private-stats-repository/build-report.cjs');
const c=clock({now:0});for(let t=1000;t<=120000;t+=1000)c.tick(t);assert.equal(c.snapshot().seconds.notes,90,'Idle time stops at 90 seconds');
c.presence(120000,false,true);for(let t=121000;t<=180000;t+=1000)c.tick(t);assert.equal(c.snapshot().seconds.notes,90,'Hidden time is excluded');
c.presence(180000,true,false);c.activity(181000);c.tick(182000);assert.equal(c.snapshot().seconds.notes,90,'Unfocused time is excluded');
c.presence(182000,true,true);c.navigate(183000,'partB');c.tick(184000);assert.deepEqual(c.snapshot().seconds,{notes:91,spreadsheets:0,partB:1});assert.deepEqual(c.snapshot().views,{notes:1,spreadsheets:0,partB:1});
const suspended=clock({now:0});suspended.tick(3600000);assert.equal(suspended.snapshot().seconds.notes,5,'Suspended timer does not count hours');assert.equal(section('#part-b/freshchoice'),'partB');assert.equal(section('#spreadsheets/service'),'spreadsheets');
const now=Date.parse('2026-12-05T04:00:00Z'),origin='https://friends.example.com';
const env={USAGE_ENABLED:'true',USAGE_SITE_ORIGIN:origin,GH_USAGE_REPO:'owner/private-stats',GH_USAGE_TOKEN:'test-only-token',USAGE_HASH_SECRET:'test-only-secret-of-at-least-thirty-two-characters'};
const id='11111111-1111-4111-8111-111111111111',visitor='22222222-2222-4222-8222-222222222222';
const event={version:1,sessionId:id,visitorId:visitor,openedAt:new Date(now-600000).toISOString(),seconds:{notes:90,spreadsheets:15,partB:0},views:{notes:1,spreadsheets:1,partB:0}};
function githubStore({isPrivate=true}={}){
 let record=null,sha=0,conflict=false,failPut=0;const calls=[];
 const response=(status,value)=>({ok:status>=200&&status<300,status,json:async()=>value});
 const fetchImpl=async(url,options)=>{calls.push({url,options});assert.equal(options.headers.Authorization,'Bearer '+env.GH_USAGE_TOKEN);
  if(!url.includes('/contents/'))return response(200,{private:isPrivate,default_branch:'main'});
  assert(url.includes('/contents/sessions/'+id+'.json'));
  if(options.method==='PUT'){
   if(failPut)return response(failPut,{});
   if(conflict){conflict=false;record.seconds.notes=120;record.views.notes=2;sha++;return response(409,{});}
   const body=JSON.parse(options.body);if(record&&body.sha!==String(sha))return response(409,{});record=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));sha++;return response(201,{});
  }
  return record?response(200,{sha:String(sha),content:Buffer.from(JSON.stringify(record)).toString('base64')}):response(404,{});
 };
 return {fetchImpl,calls,get record(){return record;},get writes(){return calls.filter(c=>c.options.method==='PUT').length;},set conflict(v){conflict=v;},set failPut(v){failPut=v;}};
}
async function request(handler,{method='POST',body=event,headers={}}={}){
 const response={statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v;},end(text=''){this.text=text;}};
 await handler({method,body,headers:{origin,'sec-fetch-site':'same-origin',...headers}},response);
 return {...response,json:response.text?JSON.parse(response.text):null};
}
(async()=>{
 let called=0;const disabled=createHandler({env:{},fetchImpl:async()=>{called++;throw Error('Must not connect');}});
 assert.deepEqual((await request(disabled,{method:'GET'})).json,{enabled:false});assert.equal((await request(disabled)).statusCode,503);assert.equal(called,0);
 const store=githubStore(),handler=createHandler({env,fetchImpl:store.fetchImpl,now:()=>now});
 assert.equal((await request(handler,{method:'GET'})).json.enabled,true);
 assert.equal((await request(handler,{headers:{origin:'https://another.example'}})).statusCode,403);
 assert.equal((await request(handler,{method:'DELETE'})).statusCode,405);
 assert.equal((await request(handler,{body:{...event,notes:'Do not upload answers'}})).statusCode,400);
 assert.equal((await request(handler,{body:'{unfinished'})).statusCode,400);
 assert.equal((await request(handler,{headers:{'content-length':'9000'}})).statusCode,413);
 assert.equal(store.writes,0);
 assert.equal((await request(handler)).statusCode,204);assert.equal(store.writes,1);
 assert.equal(store.record.seconds.notes,90);assert.equal(store.record.visitorHash.length,64);assert(!JSON.stringify(store.record).includes(visitor),'Raw browser ID is not stored');
 assert.deepEqual(Object.keys(store.record).sort(),['version','sessionId','visitorHash','startedAt','updatedAt','seconds','views'].sort());
 assert.equal((await request(handler)).statusCode,204);assert.equal(store.writes,1,'Duplicate totals do not create another commit');
 store.conflict=true;const next=structuredClone(event);next.seconds.partB=15;next.views.partB=1;
 assert.equal((await request(handler,{body:next})).statusCode,204);assert.equal(store.record.seconds.notes,120,'A concurrent snapshot cannot be rolled back');assert.equal(store.record.seconds.partB,15);
 store.failPut=429;next.seconds.partB=30;const before=store.writes;const limited=await request(handler,{body:next});assert.equal(limited.statusCode,503);assert.equal(store.writes,before+1,'Rate-limited writes are not immediately retried');assert(!limited.text.includes(env.GH_USAGE_TOKEN));
 const publicStore=githubStore({isPrivate:false});assert.equal((await request(createHandler({env,fetchImpl:publicStore.fetchImpl,now:()=>now}))).statusCode,503);assert.equal(publicStore.writes,0,'Never write usage into a public repository');
 const preview=createHandler({env:{...env,VERCEL_ENV:'preview'},fetchImpl:async()=>{throw Error('No preview collection');}});assert.deepEqual((await request(preview,{method:'GET'})).json,{enabled:false});
 const base={version:1,sessionId:id,visitorHash:'a'.repeat(64),startedAt:'2026-12-04T22:00:00Z',updatedAt:'2026-12-04T22:10:00Z',seconds:{notes:120,spreadsheets:30,partB:0},views:{notes:1,spreadsheets:1,partB:0}};
 const second={...structuredClone(base),sessionId:'33333333-3333-4333-8333-333333333333',seconds:{notes:0,spreadsheets:0,partB:60},views:{notes:0,spreadsheets:0,partB:1}};
 const third={...structuredClone(base),sessionId:'44444444-4444-4444-8444-444444444444',visitorHash:'b'.repeat(64),seconds:{notes:0,spreadsheets:40,partB:0},views:{notes:0,spreadsheets:2,partB:0}};
 const report=build([base,structuredClone(base),second,third,null],new Date(now).toISOString());
 assert.deepEqual(report.totals,{uniqueBrowsers:2,visits:3,pageViews:5,activeSeconds:250,averageActiveSecondsPerVisit:83});assert.equal(report.daily[0].date,'2026-12-05');assert.equal(report.daily[0].uniqueBrowsers,2);assert.equal(report.sections.spreadsheets.activeSeconds,70);assert.equal(report.invalidRecordsSkipped,1);assert(!JSON.stringify(report).includes('a'.repeat(64)),'Report excludes browser hashes');assert(markdown(report).includes('4m 10s'));
 const config=JSON.stringify(require('./vercel.json'));assert(config.includes("connect-src 'self'"));
 const client=fs.readFileSync('usage.js','utf8');assert(!/FriendsCore|enterprise-friends-v1|\.value|\.innerText|\.textContent\s*\)/.test(client),'Collector never reads study draft values or page text');
 console.log('Private-only storage, invalid requests, no draft uploads, duplicate/concurrent snapshots, rate limits, idle/hidden timing and reconciled private reports passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
