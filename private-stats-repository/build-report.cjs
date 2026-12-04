'use strict';
const fs=require('node:fs'),path=require('node:path');
const SECTIONS=['notes','spreadsheets','partB'],NAMES={notes:'Notes',spreadsheets:'Spreadsheets',partB:'Part B'};
const day=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));
function build(records,generatedAt=new Date().toISOString()){
 const sessions=new Map();let invalidRecordsSkipped=0;
 for(const record of records){
  if(!record||record.version!==1||!/^[0-9a-f-]{36}$/.test(record.sessionId||'')||!/^[0-9a-f]{64}$/.test(record.visitorHash||'')||!Number.isFinite(Date.parse(record.startedAt))||!Number.isFinite(Date.parse(record.updatedAt))||!SECTIONS.every(s=>Number.isInteger(record.seconds?.[s])&&record.seconds[s]>=0&&record.seconds[s]<=43200&&Number.isInteger(record.views?.[s])&&record.views[s]>=0&&record.views[s]<=2000)){invalidRecordsSkipped++;continue;}
  const old=sessions.get(record.sessionId);if(old&&old.visitorHash!==record.visitorHash){invalidRecordsSkipped++;continue;}
  if(old){for(const s of SECTIONS){old.seconds[s]=Math.max(old.seconds[s],record.seconds[s]);old.views[s]=Math.max(old.views[s],record.views[s]);}old.updatedAt=[old.updatedAt,record.updatedAt].sort().at(-1);}else sessions.set(record.sessionId,structuredClone(record));
 }
 const visitors=new Set(),daily=new Map(),sections=Object.fromEntries(SECTIONS.map(s=>[s,{name:NAMES[s],pageViews:0,activeSeconds:0,visitors:new Set()}]));
 let activeSeconds=0,pageViews=0;
 for(const r of sessions.values()){
  visitors.add(r.visitorHash);const date=day(r.startedAt);if(!daily.has(date))daily.set(date,{date,visits:0,pageViews:0,activeSeconds:0,visitors:new Set()});const d=daily.get(date);d.visits++;d.visitors.add(r.visitorHash);
  for(const s of SECTIONS){activeSeconds+=r.seconds[s];pageViews+=r.views[s];d.activeSeconds+=r.seconds[s];d.pageViews+=r.views[s];sections[s].activeSeconds+=r.seconds[s];sections[s].pageViews+=r.views[s];if(r.views[s])sections[s].visitors.add(r.visitorHash);}
 }
 return {version:1,generatedAt,timeZone:'Australia/Sydney',totals:{uniqueBrowsers:visitors.size,visits:sessions.size,pageViews,activeSeconds,averageActiveSecondsPerVisit:sessions.size?Math.round(activeSeconds/sessions.size):0},sections:Object.fromEntries(SECTIONS.map(s=>{const {visitors,...values}=sections[s];return [s,{...values,uniqueBrowsers:visitors.size}];})),daily:[...daily.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(({visitors,...values})=>({...values,uniqueBrowsers:visitors.size})),invalidRecordsSkipped,definitions:{uniqueBrowsers:'Random identifiers saved in each browser. This estimates browsers, not individual people.',visits:'One page load until it closes; reloading opens a new visit.',pageViews:'The initial section plus each navigation within the app.',activeSeconds:'Estimated visible, focused time, stopping after 90 seconds without activity. A single timer gap counts at most 5 seconds.',daily:'Visits and their active time are grouped by the visit start date in Sydney.',coverage:'Only configured, participating browsers from activation onward. Blocked requests, offline exits and disabled tracking may be missing. Snapshots are best effort, not proof of study.'}};
}
function duration(seconds){const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return [h?h+'h':'',m?m+'m':'',s||!h&&!m?s+'s':''].filter(Boolean).join(' ');}
function markdown(report){const t=report.totals;return '# Enterprise friends website usage\n\nPrivate report. Updated '+report.generatedAt+'.\n\n| Measure | Recorded value |\n| --- | ---: |\n| Estimated unique browsers | '+t.uniqueBrowsers+' |\n| Visits (page loads) | '+t.visits+' |\n| Section views | '+t.pageViews+' |\n| Active time | '+duration(t.activeSeconds)+' |\n| Average active time per visit | '+duration(t.averageActiveSecondsPerVisit)+' |\n\n## By section\n\n| Section | Unique browsers | Views | Active time |\n| --- | ---: | ---: | ---: |\n'+SECTIONS.map(s=>{const v=report.sections[s];return '| '+v.name+' | '+v.uniqueBrowsers+' | '+v.pageViews+' | '+duration(v.activeSeconds)+' |';}).join('\n')+'\n\n## By visit start date (Sydney)\n\n| Date | Unique browsers | Visits | Active time |\n| --- | ---: | ---: | ---: |\n'+report.daily.map(v=>'| '+v.date+' | '+v.uniqueBrowsers+' | '+v.visits+' | '+duration(v.activeSeconds)+' |').join('\n')+'\n\n## How to read this\n\n'+Object.values(report.definitions).map(t=>'- '+t).join('\n')+'\n\nSection visitor counts can overlap. Daily visitor counts must not be added to get all-time visitors. No names, study notes, answers or formulas are included. See stats.json for the numeric report.\n';}
function main(root=process.cwd()){
 const directory=path.join(root,'sessions');const records=[];
 if(fs.existsSync(directory))for(const file of fs.readdirSync(directory)){if(!file.endsWith('.json'))continue;try{records.push(JSON.parse(fs.readFileSync(path.join(directory,file),'utf8')));}catch{records.push(null);}}
 const report=build(records);fs.writeFileSync(path.join(root,'stats.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(root,'USAGE.md'),markdown(report));return report;
}
if(require.main===module)main();module.exports={build,markdown,main};
