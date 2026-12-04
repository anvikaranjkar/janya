'use strict';
const {createHmac}=require('node:crypto');
const SECTIONS=['notes','spreadsheets','partB'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
function validate(value,now){
 if(!exact(value,['version','sessionId','visitorId','openedAt','seconds','views'])||value.version!==1||!UUID.test(value.sessionId)||!UUID.test(value.visitorId))return null;
 if(!exact(value.seconds,SECTIONS)||!exact(value.views,SECTIONS))return null;
 const started=Date.parse(value.openedAt);
 if(!Number.isFinite(started)||started>now+5000||started<now-86400000)return null;
 for(const s of SECTIONS)if(!Number.isInteger(value.seconds[s])||value.seconds[s]<0||value.seconds[s]>43200||!Number.isInteger(value.views[s])||value.views[s]<0||value.views[s]>2000)return null;
 const active=SECTIONS.reduce((n,s)=>n+value.seconds[s],0),views=SECTIONS.reduce((n,s)=>n+value.views[s],0);
 if(!views||views>2000||active>43200||active>(now-started)/1000+10)return null;
 return value;
}
function merge(previous,event,visitorHash,now){
 if(previous&&(previous.sessionId!==event.sessionId||previous.visitorHash!==visitorHash))throw Error('Identity conflict');
 const record={version:1,sessionId:event.sessionId,visitorHash,startedAt:previous?.startedAt||event.openedAt,updatedAt:now,seconds:{},views:{}};
 for(const s of SECTIONS){record.seconds[s]=Math.max(previous?.seconds?.[s]||0,event.seconds[s]);record.views[s]=Math.max(previous?.views?.[s]||0,event.views[s]);}
 return record;
}
function configuration(env){
 if(env.USAGE_ENABLED!=='true'||env.VERCEL_ENV&&env.VERCEL_ENV!=='production')return null;
 const repo=env.GH_USAGE_REPO||'',token=env.GH_USAGE_TOKEN||'',secret=env.USAGE_HASH_SECRET||'';
 let origin;try{origin=new URL(env.USAGE_SITE_ORIGIN);if(origin.protocol!=='https:'||origin.origin!==env.USAGE_SITE_ORIGIN)return null;}catch{return null;}
 if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||!token||secret.length<32)return null;
 return {repo,token,secret,origin:origin.origin};
}
function createHandler({env=process.env,fetchImpl=global.fetch,now=()=>Date.now()}={}){
 return async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const reply=(status,body)=>{res.statusCode=status;if(body===undefined)return res.end();res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return reply(405,{error:'Method not allowed'});}
  const config=configuration(env);if(!config)return req.method==='GET'?reply(200,{enabled:false}):reply(503,{error:'Usage statistics are not configured'});
  if(req.method==='POST'&&(req.headers.origin!==config.origin||req.headers['sec-fetch-site']==='cross-site'))return reply(403,{error:'Origin not allowed'});
  let event;
  if(req.method==='POST'){
   try{if(Number(req.headers['content-length']||0)>4096)return reply(413,{error:'Request too large'});let body=req.body;if(Buffer.isBuffer(body))body=body.toString('utf8');if(typeof body==='string'){if(Buffer.byteLength(body)>4096)return reply(413,{error:'Request too large'});body=JSON.parse(body);}event=validate(body,now());if(!event)return reply(400,{error:'Invalid usage totals'});}catch{return reply(400,{error:'Invalid usage totals'});}
  }
  const api='https://api.github.com/repos/'+config.repo;
  const github=async(url,options={})=>fetchImpl(url,{...options,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+config.token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'Enterprise-Friends-Usage',...options.headers},signal:AbortSignal.timeout(8000)});
  try{
   // Check on every write. A public repository is never an allowed destination.
   const metadata=await github(api);if(!metadata.ok)throw Error('Repository unavailable');const repository=await metadata.json();
   if(repository.private!==true||!repository.default_branch)throw Error('Private repository required');
   if(req.method==='GET')return reply(200,{enabled:true});
   const branch=repository.default_branch,path='sessions/'+event.sessionId.toLowerCase()+'.json',url=api+'/contents/'+path;
   const visitorHash=createHmac('sha256',config.secret).update(event.visitorId.toLowerCase()).digest('hex');
   for(let attempt=0;attempt<3;attempt++){
    const get=await github(url+'?ref='+encodeURIComponent(branch));let previous=null,sha;
    if(get.ok){const file=await get.json();sha=file.sha;previous=JSON.parse(Buffer.from(file.content,'base64').toString('utf8'));}else if(get.status!==404)throw Error('Cannot read session');
    const record=merge(previous,event,visitorHash,new Date(now()).toISOString());
    if(previous&&JSON.stringify(record.seconds)===JSON.stringify(previous.seconds)&&JSON.stringify(record.views)===JSON.stringify(previous.views))return reply(204);
    const put=await github(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Update anonymous study usage',content:Buffer.from(JSON.stringify(record,null,2)+'\n').toString('base64'),branch,...(sha?{sha}:{})})});
    if(put.ok)return reply(204);
    if(put.status!==409&&put.status!==422)throw Error('Cannot save session');
   }
   throw Error('Concurrent update');
  }catch{return reply(503,{error:'Usage statistics could not be saved'});}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;module.exports.validate=validate;module.exports.merge=merge;module.exports.configuration=configuration;
