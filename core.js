/* Browser-only drafts. This key never reads the main study site's saved work. */
(function(root){
'use strict';
const KEY='enterprise-friends-v1',object=x=>x&&typeof x==='object'&&!Array.isArray(x),data=()=>root.FRIENDS_DATA;
const initial=()=>({version:1,selected:{note:data().notes[0].id,sheet:data().sheets[0].id,paper:data().papers[0].id},notes:[],sheets:{},papers:{}});
function normalize(value){
 const state=initial();if(!object(value)||value.version!==1)return state;
 for(const [key,list]of [['note',data().notes],['sheet',data().sheets],['paper',data().papers]])if(list.some(i=>i.id===value.selected?.[key]))state.selected[key]=value.selected[key];
 state.notes=[...new Set((Array.isArray(value.notes)?value.notes:[]).filter(id=>data().notes.some(n=>n.id===id)))];
 for(const p of data().sheets){const old=value.sheets?.[p.id];if(!object(old))continue;const s={answers:{},inputs:{},filters:{},checked:old.checked===true};for(const q of p.questions)if(typeof old.answers?.[q.cell]==='string')s.answers[q.cell]=old.answers[q.cell].slice(0,4096);
  for(const [cell,original]of Object.entries(p.cells)){if(!/^J\d+$/.test(cell)||old.inputs?.[cell]===undefined)continue;const input=old.inputs[cell];if(typeof original==='number'){if(input==='')s.inputs[cell]='';else if(typeof input==='number'&&Number.isFinite(input)&&input>=0)s.inputs[cell]=input;}else if(typeof input==='string')s.inputs[cell]=input.slice(0,80);}
  for(const [col,index]of [['B',1],['C',2]])if(typeof old.filters?.[col]==='string'&&p.rows.some(r=>String(r[index])===old.filters[col]))s.filters[col]=old.filters[col];state.sheets[p.id]=s;
 }
 for(const p of data().papers){const old=value.papers?.[p.id];if(!object(old))continue;state.papers[p.id]={answers:{}};for(const q of p.questions)if(typeof old.answers?.[q.id]==='string')state.papers[p.id].answers[q.id]=old.answers[q.id].slice(0,50000);}
 return state;
}
function load(storage){let raw;try{raw=storage.getItem(KEY);if(!raw)return {state:initial(),error:''};const value=JSON.parse(raw);if(!object(value)||value.version!==1)throw Error('Unsupported saved draft');return {state:normalize(value),error:''};}catch{let kept=false;if(raw)try{storage.setItem(KEY+'-recovery',raw);kept=true;}catch{}return {state:initial(),error:kept?'An unreadable earlier draft has been kept as a recovery copy in this browser. A fresh workspace is open.':'Browser storage is unavailable or contains an unreadable draft. Keep this tab open; changes may not survive closing it.'};}}
function save(storage,state){try{storage.setItem(KEY,JSON.stringify(normalize(state)));return true;}catch{return false;}}
const sheet=(state,id)=>state.sheets[id]||=( {answers:{},inputs:{},filters:{},checked:false} );
const paper=(state,id)=>state.papers[id]||=( {answers:{}} );
function engine(state,p){const s=sheet(state,p.id),cells={...p.cells};p.headers.forEach((h,i)=>cells[SheetEngine.letters(i)+'1']=h);p.rows.forEach((row,i)=>row.forEach((v,j)=>cells[SheetEngine.letters(j)+(i+2)]=v));for(const cell of Object.keys(p.cells))if(/^J\d+$/.test(cell)&&s.inputs[cell]!==undefined)cells[cell]=s.inputs[cell];for(const q of p.questions)cells[q.cell]=s.answers[q.cell]||'';return new SheetEngine(cells,{sheets:{Practice:cells},activeSheet:'Practice'});}
function check(state,p){const e=engine(state,p);return p.questions.map(q=>({cell:q.cell,...FriendsGrade.checkFormula(e,q)}));}
function visibleRows(state,p){const s=sheet(state,p.id);return p.rows.map((values,i)=>({row:i+2,values})).filter(r=>(!s.filters.B||String(r.values[1])===s.filters.B)&&(!s.filters.C||String(r.values[2])===s.filters.C));}
root.FriendsCore={KEY,initial,normalize,load,save,sheet,paper,engine,check,visibleRows};if(typeof module!=='undefined')module.exports=root.FriendsCore;
})(typeof window!=='undefined'?window:globalThis);
