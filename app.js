{
const $=i=>document.getElementById(i),KEY='bio-calendar',DAY1='2026-12-23';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* dates are local calendar days, kept as YYYY-MM-DD */
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const at=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const plus=(s,n)=>{const d=at(s);d.setDate(d.getDate()+n);return iso(d)};
const fmt=(s,o)=>at(s).toLocaleDateString('en-GB',o),valid=s=>/^\d{4}-\d\d-\d\d$/.test(s);
const today=()=>iso(new Date());

/* saved state: done ticks, one date per day, paper scores. pend holds changes not yet in the cloud copy. */
let S={done:{},dates:{},score:{}},pend={},db=null,ready=false,busy=false;
try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');S={...S,...o.S};pend=o.pend||{}}catch{}
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify({S,pend}))}catch{}};
const put=(k,v)=>{const[a,b]=k.split('/');if(v==null)delete S[a][b];else S[a][b]=v};
function set(changes){for(const[k,v]of Object.entries(changes)){put(k,v);pend[k]=v}local();push()}
async function push(){
  if(!db||!ready||busy||!Object.keys(pend).length)return;busy=true;const sent={...pend};
  try{await db.doc('plan/state').set(JSON.parse(JSON.stringify(S)));for(const k in sent)if(pend[k]===sent[k])delete pend[k];local();$('net').textContent='';busy=false;push()}
  catch{busy=false;$('net').textContent='Saved on this device. Not synced yet.'}
}

const dates=()=>PLAN.map((_,i)=>valid(S.dates[i])?S.dates[i]:plus(DAY1,i));
const items=i=>{const d=PLAN[i],o=[];(d.l||d.b||[]).forEach(x=>o.push(i+'-'+x[0]));(d.end||[]).forEach(x=>o.push(i+'-'+x[0]));(d.p||[]).forEach(x=>o.push(i+'-'+x));if(d.paper)o.push(i+'-weak');return o.map(k=>k.replace(/\./g,'_'))};
const prog=i=>{const a=items(i);return a.filter(k=>S.done[k]).length/a.length};
const marks=d=>(d.l||[]).flatMap(l=>l.slice(2)).reduce((s,q)=>s+q[2],0);
let sel=0;
const fromHash=()=>{const m=/^day-(\d+)$/.exec(location.hash.slice(1));if(m&&PLAN[m[1]-1])return m[1]-1;const D=dates(),t=D.indexOf(today());if(t>=0)return t;const n=PLAN.findIndex((_,i)=>prog(i)<1);return n<0?0:n};

function calendar(){
  const D=dates(),s=[...D].sort(),a=at(s[0]),off=(a.getDay()+6)%7,first=plus(s[0],-off),last=at(s.at(-1)),n=Math.round((last-at(first))/864e5)+1,cells=Math.ceil(n/7)*7,t=today();
  let h='';
  for(let c=0;c<cells;c++){const x=plus(first,c),i=D.indexOf(x),lab=fmt(x,at(x).getDate()===1||c===0?{day:'numeric',month:'short'}:{day:'numeric'});
    if(i<0){h+=`<div class="off">${lab}</div>`;continue}
    const d=PLAN[i],p=prog(i);
    h+=`<button class="day ${d.paper?'paper':''} ${p===1?'done':''}" id="c${i}" data-i="${i}" aria-pressed="${i===sel}" aria-label="${esc(fmt(x,{weekday:'long',day:'numeric',month:'long'}))}: ${esc(d.t)}, ${Math.round(p*100)}% done"><span class="d"><b>${lab}</b><span class="t">${p===1?'Done':x===t?'Today':'Day '+(i+1)}</span></span><span class="no">${d.paper?'P'+d.paper:d.ch}</span><span class="n">${esc(d.short)}</span><span class="p"><i style="width:${p*100}%"></i></span></button>`}
  $('cal').innerHTML=h;$('start').value=D[0];
  $('sum').textContent=`Chapters 12 to 19, then two exam-paper days. ${PLAN.filter((_,i)=>prog(i)===1).length} of ${PLAN.length} days done.`;
}
const pdf=(s,p,k)=>`https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9700_${s}_${k}_${p}.pdf`;
const pname=k=>{const[s,p]=k.split('-');return`${s[0]==='s'?'May/June':'Oct/Nov'} 20${s.slice(1)}, Paper ${p}`};
const row=(key,body)=>{key=key.replace(/\./g,'_');return`<li class="${S.done[key]?'ok':''}"><label><input type="checkbox" id="t-${esc(key)}" data-k="${esc(key)}" ${S.done[key]?'checked':''} aria-label="Done"></label><div class="x">${body}</div></li>`};
const plink=k=>{const[s,p]=k.split('-');return`<b>${pname(k)}</b><span class="q"><a href="${pdf(s,p,'qp')}" target="_blank" rel="noopener">Question paper</a><a href="${pdf(s,p,'ms')}" target="_blank" rel="noopener">Mark scheme</a></span>`};
function plan(){
  const d=PLAN[sel],i=sel,x=dates()[i],u=d.link?'https://claude.ai/artifact/'+d.link:'',A=(h,t,c='')=>`<a class="${c}" href="${u}#${h}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const g=(h,r)=>r.length?`<div class="group"><h3>${h}</h3><ul>${r.join('')}</ul></div>`:'';
  let info='',body='',next='';
  if(d.link){const n=d.l.length,m=marks(d),mins=n*10+m*2,f=d.l.find(l=>!S.done[i+'-'+l[0]]);
    info=`<p>${n} lessons and ${m} marks of past-paper questions. Allow about ${Math.round(mins/30)/2} hours, at 10 minutes a lesson and 2 minutes a mark with marking.</p><p>For each lesson: read it, work the diagram, then write your answer to the question before you open its mark points.</p>`;
    next=f?A(f[0],(S.done[i+'-'+d.l[0][0]]?'Carry on: ':'Start: ')+f[1],'b go'):A(d.end[1][0],'Review weak points','b go');
    body=g('Lessons and their questions',d.l.map(l=>row(i+'-'+l[0],A(l[0],l[1],'l')+`<span class="q">${l.slice(2).map(q=>A(q[0],`${q[1]} [${q[2]}]`)).join('')}</span>`)))+g('Finish the chapter',d.end.map(l=>row(i+'-'+l[0],A(l[0],l[1],'l'))))}
  else if(d.paper){info=d.paper===4?'<p>Sit it in one go: 100 marks in 2 hours. Mark it with the mark scheme, and tick a point only if your words clearly say it.</p>':'<p>30 marks in 1 hour 15 minutes for each paper. Read the book chapter first, then sit both papers and mark them.</p>';
    const gs=PLAN.filter(p=>p.link).map(p=>`<a href="https://claude.ai/artifact/${p.link}#${p.end[1][0]}" target="_blank" rel="noopener">Ch ${p.ch}</a>`).join('');
    body=g('Read',(d.b||[]).map(b=>row(i+'-'+b[0],`<b>${esc(b[1])}</b><span>Book ${esc(b[0])}, page ${b[2]}</span>`)))+g('Sit and mark',d.p.map(k=>row(i+'-'+k,plink(k))))+g('Close the gaps',[row(i+'-weak',`<b>Redo weak points in every chapter</b><span class="q">${gs}</span>`)])+(d.extra?`<div class="group"><h3>If you have time</h3><ul><li class="solo"><div class="x">${plink(d.extra)}</div></li></ul></div>`:'')}
  else{info='<p class="note">The interactive guide for this chapter is not ready yet. Its lesson and question links will appear here. Until then, these are the book sections to read.</p>';
    body=g('Book sections',d.b.map(b=>row(i+'-'+b[0],`<b>${esc(b[0])} ${esc(b[1])}</b><span>Page ${b[2]}</span>`)))}
  $('plan').innerHTML=`<div class="side"><p class="when">Day ${i+1}, ${fmt(x,{weekday:'long',day:'numeric',month:'long'})}</p><h2>${d.ch?`Chapter ${d.ch}: `:''}${esc(d.t)}</h2>${info}${next?`<div>${next}</div>`:''}</div><div>${body}</div>`;
}
function papers(){
  $('papers').innerHTML=[[42,100],[52,30]].map(([p,max])=>`<table><thead><tr><th>Paper ${p}</th><th>Open</th><th>Score / ${max}</th></tr></thead><tbody>${PAPERS.filter(s=>p===42||s!=='w19').map(s=>`<tr><td>${s[0]==='s'?'May/June':'Oct/Nov'} 20${s.slice(1)}</td><td><a href="${pdf(s,p,'qp')}" target="_blank" rel="noopener">Paper</a> <a href="${pdf(s,p,'ms')}" target="_blank" rel="noopener">Scheme</a></td><td><input type="number" inputmode="numeric" min="0" max="${max}" id="s-${s}-${p}" data-s="${s}-${p}" aria-label="Score for ${s} Paper ${p} out of ${max}" value="${esc(S.score[s+'-'+p]??'')}"></td></tr>`).join('')}</tbody></table>`).join('')}
const draw=()=>{calendar();plan()};
const all=()=>{draw();if(!$('papers').contains(document.activeElement))papers()};

$('cal').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;sel=+b.dataset.i;location.hash='day-'+(sel+1);draw();$('c'+sel).focus({preventScroll:true});if(innerWidth<900)$('plan').scrollIntoView({block:'start'})};
$('plan').onchange=e=>{const k=e.target.dataset.k;if(!k)return;set({['done/'+k]:e.target.checked?1:null});draw();$('t-'+k)?.focus({preventScroll:true})};
$('papers').onchange=e=>{const k=e.target.dataset.s;if(!k)return;const v=e.target.value.trim(),n=Math.max(0,Math.min(+e.target.max,Math.round(+v)));set({['score/'+k]:v===''||isNaN(n)?null:n});e.target.value=v===''?'':n};
/* unfinished days run one after another from a date; finished days keep theirs */
function flow(from,all){const o={},D=dates(),keep=new Set(all?[]:D.filter((_,i)=>prog(i)===1));let x=from;PLAN.forEach((_,i)=>{if(!all&&prog(i)===1){o['dates/'+i]=D[i];return}while(keep.has(x))x=plus(x,1);o['dates/'+i]=x;x=plus(x,1)});set(o);draw()}
$('start').onchange=e=>{if(valid(e.target.value))flow(e.target.value,true)};
$('move').onclick=()=>{flow(today(),false);$('net').textContent='Moved. Finished days kept their dates.'};
addEventListener('hashchange',()=>{sel=fromHash();draw()});
sel=fromHash();all();

(async()=>{
  try{db=await window.claude?.use?.('db')??null}catch{}
  if(!db)return;
  db.doc('plan/state').onSnapshot(s=>{
    if(s.metadata?.fromCache&&!s.exists)return;
    if(s.exists){const r=s.data();S={done:{...r.done},dates:{...r.dates},score:{...r.score}};for(const k in pend)put(k,pend[k]);local()}
    else for(const a in S)for(const b in S[a])pend[a+'/'+b]=S[a][b];
    if(!s.metadata?.fromCache)ready=true;all();push()},()=>{$('net').textContent='Saved on this device only.'});
})();
}
