/* Optional same-origin usage totals. No access to notes, formulas or answers. */
(function(){
'use strict';
const preferenceKey='enterprise-friends-usage-choice',browserKey='enterprise-friends-usage-browser';
let stopped=false,clock,sessionId,visitorId,openedAt,interval,lastSent='',pending=false;
const privacySignal=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';
function optedOut(){try{return localStorage.getItem(preferenceKey)==='off';}catch{return true;}}
function stop(){
 stopped=true;clearInterval(interval);
 try{localStorage.setItem(preferenceKey,'off');localStorage.removeItem(browserKey);}catch{}
 const button=document.querySelector('#usage-toggle');if(button)button.textContent='Usage statistics are off';
 const state=document.querySelector('#usage-state');if(state)state.textContent='No further usage totals will be sent from this browser.';
}
function notice(enabled){
 const footer=document.querySelector('footer');if(!footer)return;
 const details=document.createElement('details');details.className='usage-notice';
 const summary=document.createElement('summary');summary.textContent='Usage statistics';details.append(summary);
 const text=document.createElement('p');text.id='usage-state';text.textContent=enabled?'This site shares a random browser identifier, visit counts and estimated active time with the owner’s private GitHub repository. Names, notes, answers and formulas are not sent. Hidden tabs and inactivity do not count.':'Usage statistics are off for this browser.';details.append(text);
 const button=document.createElement('button');button.id='usage-toggle';button.className='secondary';button.type='button';button.textContent=enabled?'Turn usage statistics off':'Usage statistics are off';button.disabled=!enabled;button.onclick=()=>{stop();button.disabled=true;};details.append(button);footer.append(details);
}
function payload(){return {version:1,sessionId,visitorId,openedAt,...clock.snapshot()};}
function send(final=false){
 if(stopped||!clock)return;clock.tick(Date.now());
 const body=JSON.stringify(payload());if(body===lastSent||pending&&!final)return;
 if(final&&navigator.sendBeacon){
  if(navigator.sendBeacon('/api/usage',new Blob([body],{type:'application/json'})))return;
 }
 pending=true;
 fetch('/api/usage',{method:'POST',headers:{'Content-Type':'application/json'},body,credentials:'omit',keepalive:true}).then(r=>{if(r.ok)lastSent=body;}).catch(()=>{}).finally(()=>{pending=false;});
}
async function start(){
 let enabled=false;try{const r=await fetch('/api/usage',{credentials:'omit',cache:'no-store'});if(!r.ok)return;enabled=(await r.json()).enabled===true;}catch{return;}
 if(!enabled)return;
 if(optedOut()||privacySignal()){notice(false);return;}
 try{visitorId=localStorage.getItem(browserKey);if(!/^[a-f0-9-]{36}$/.test(visitorId||'')){visitorId=crypto.randomUUID();localStorage.setItem(browserKey,visitorId);}}catch{return;}
 sessionId=crypto.randomUUID();openedAt=new Date().toISOString();
 clock=FriendsUsageCore.clock({now:Date.now(),current:FriendsUsageCore.section(location.hash)});
 clock.presence(Date.now(),document.visibilityState==='visible',document.hasFocus());notice(true);
 const activity=()=>clock.activity(Date.now());
 for(const event of ['pointerdown','pointermove','keydown','scroll','touchstart'])window.addEventListener(event,activity,{passive:true});
 const presence=()=>{clock.presence(Date.now(),document.visibilityState==='visible',document.hasFocus());if(document.visibilityState!=='visible')send(true);};
 document.addEventListener('visibilitychange',presence);window.addEventListener('focus',presence);window.addEventListener('blur',presence);
 window.addEventListener('hashchange',()=>clock.navigate(Date.now(),FriendsUsageCore.section(location.hash)));
 window.addEventListener('pagehide',()=>send(true));
 window.addEventListener('pageshow',e=>{if(e.persisted)presence();});
 window.addEventListener('storage',e=>{if(e.key===preferenceKey&&e.newValue==='off')stop();});
 let elapsed=0;interval=setInterval(()=>{if(stopped)return;clock.tick(Date.now());if(++elapsed>=600){elapsed=0;send();}},1000);
 send();
}
start();
})();
