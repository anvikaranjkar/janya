/* Usage counters only. This module cannot access study drafts. */
(function(root){
'use strict';
const SECTIONS=['notes','spreadsheets','partB'];
const empty=()=>Object.fromEntries(SECTIONS.map(s=>[s,0]));
const section=hash=>hash.startsWith('#spreadsheets')?'spreadsheets':hash.startsWith('#part-b')?'partB':'notes';
function clock({now=0,current='notes',idleMs=90000}={}){
 let lastTick=now,lastActivity=now,active=0,visible=true,focused=true,selected=current;
 const seconds=empty(),views=empty();views[selected]=1;
 function tick(at){
  const end=Math.min(at,lastActivity+idleMs);
  const elapsed=Math.max(0,Math.min(5000,end-lastTick));
  if(visible&&focused){seconds[selected]+=elapsed/1000;active+=elapsed/1000;}
  lastTick=at;
 }
 return {
  tick,
  activity(at){tick(at);lastActivity=at;},
  presence(at,isVisible,hasFocus){tick(at);visible=isVisible;focused=hasFocus;if(visible&&focused)lastActivity=at;},
  navigate(at,next){tick(at);selected=next;views[next]++;lastActivity=at;},
  snapshot(){return {seconds:Object.fromEntries(SECTIONS.map(s=>[s,Math.floor(seconds[s])])),views:{...views}};}
 };
}
const api={SECTIONS,empty,section,clock};root.FriendsUsageCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
