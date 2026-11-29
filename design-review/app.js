'use strict';
const prefs=new URLSearchParams(location.search);
const initialLook=prefs.get('look')==='field'?'field':'precision';
let restored=null;
try{restored=JSON.parse(localStorage.getItem('cymatyx-design-draft-v1'));}catch{}
const fallback=seedDraft();
const state={look:initialLook,space:'Experience',applied:0,browse:0,tune:{carrier:128,beat:4,field:.25,gain:65},manual:false,mode:'Preset',run:null,
 draft:restored?.segments?.[0]?.tracks?.[0]?.points?.length?restored:fallback,saved:!!restored,armed:false,dirty:false,segment:0,lane:0,key:0,
 runs:seedRuns(),record:'study-3',follow:true,compare:'',cursor:0,study:0,query:'',reply:'Ask what the selected preset changes, or inspect the sample signal.',method:'AUTO',brain:'Fixed lines',provider:'OpenAI',voice:'Local Kokoro',screen:'off',coupling:.6,threshold:65};
try{const r=JSON.parse(localStorage.getItem('cymatyx-design-runs-v1'));if(Array.isArray(r)&&r.length&&r.every(x=>typeof x.id==='string'&&x.length>0))state.runs=r;}catch{}
const draftSlots={A:state.draft,B:seedDraft()};
draftSlots.B.name='Uncoupled comparison';state.slot='A';state.assign='Fixed';state.baseline=10;
try{const trial=JSON.parse(localStorage.getItem('cymatyx-design-trial-v1'));if(trial&&trial.slots?.A&&trial.slots?.B){Object.assign(draftSlots,trial.slots);state.slot=trial.slot;state.assign=trial.assign;state.baseline=trial.baseline;state.draft=copy(draftSlots[state.slot]);}}catch{}
const shell=document.querySelector('#shell'),dialog=document.querySelector('#dialog'),dialogBody=document.querySelector('#dialogBody');
let nextDraft=null,msgTimer;
function message(s){const n=document.querySelector('#message');n.textContent=s;clearTimeout(msgTimer);msgTimer=setTimeout(()=>n.textContent='',3400);}
function modal(title,html){dialogBody.innerHTML='<div class="row between"><h2>'+esc(title)+'</h2>'+btn('Close','close')+'</div>'+html;if(!dialog.open)dialog.showModal();}
const pages={Experience:experience,Instrument:instrument,Composer:composer,Experiments:experiments,Research:research,Settings:settings};
function transport(){
 const r=state.run;
 return '<footer><div class="transportState"><i class="lamp '+(r?'lit':'')+'"></i><div><small>'+ (r?'SIMULATED SESSION':'READY TO START')+'</small><b>'+esc(r?.name||applied().name)+'</b></div></div><div class="footContext"><small>'+ (r?'Running score':'Next score')+'</small><b>'+esc(r?r.draft?.name||'Base only':state.armed?(state.assign==='Fixed'?state.draft.name:'Random A/B at start'):'Base only')+'</b></div><div class="footContext outputs"><small>Session outputs</small><b>Silent　·　Screen '+(state.screen==='on'?'requested':'off')+'</b></div><div class="footContext player"><small>Recording player</small><b>Independent · idle</b></div><span class="push"></span><time id="clock">'+clock(r?Math.floor((Date.now()-r.start)/1000):0)+'</time>'+btn(r?'■　Stop session':'▶　Start session',r?'stop':'start','','transportBtn '+(r?'stop':''))+'</footer>';
}
function render(){
 const scroll=shell.querySelector('main')?.scrollTop||0;
 document.body.dataset.look=state.look;document.body.dataset.page=state.space;
 const nav=spaces.map(x=>'<button data-do="nav" data-v="'+x+'" '+(state.space===x?'aria-current="page"':'')+'>'+icon(x)+'<span>'+x+'</span></button>').join('');
 shell.innerHTML='<header><div class="wordmark">'+icon('brand')+'Cymatyx</div><span class="edition">'+(state.look==='precision'?'Precision':'Field')+'</span><span class="push"></span><span class="samplelabel">Illustrative data · playback disabled</span><div class="looks" aria-label="Visual treatment">'+['precision','field'].map(x=>'<button aria-pressed="'+(state.look===x)+'" data-do="look" data-v="'+x+'">'+(x==='precision'?'Precision':'Field')+'</button>').join('')+'</div></header><nav aria-label="Workspaces">'+nav+'</nav><main id="workspace" tabindex="-1"><div class="pageTitle"><div><h1>'+({Experience:'Session experience',Instrument:'Signal path',Composer:'Session composer',Experiments:'Session notebook',Research:'Research library',Settings:'Device settings'}[state.space])+'</h1></div><div class="pageState"><i class="lamp '+(active()?'lit':'')+'"></i>'+ (active()?'Demo running':'Session idle')+'</div></div>'+pages[state.space]()+'</main>'+transport();
 shell.querySelector('main').scrollTop=scroll;
 if(active()&&state.space==='Settings')shell.querySelector('[data-set="method"]').disabled=true;
}
function navigate(x){if(!pages[x])return;state.space=x;render();const main=shell.querySelector('main');main.scrollTop=0;main.focus({preventScroll:true});}
function pickDraft(d){
 state.draft=d;state.segment=state.lane=state.key=0;state.dirty=true;state.armed=false;state.saved=false;navigate('Composer');
}
function proposeDraft(d){
 if(!state.dirty){pickDraft(d);return;}
 nextDraft=d;modal('Replace the current draft?','<p>The editor contains unsaved changes. The running score keeps its existing snapshot.</p>'+btn('Replace draft','confirmDraft','','primary'));
}
function draftFor(i){const d=seedDraft(),p=recipes[i];d.name=p.name+' study';d.base=i;d.segments[0].tracks[0].rate=p.beat;d.segments[0].tracks[1].rate=p.field;return d;}
function apply(i){const p=recipes[i];state.applied=i;for(const k of ['carrier','beat','field'])changeTune(k,p[k]);state.manual=false;state.mode='Preset';}
function persistRuns(){try{localStorage.setItem('cymatyx-design-runs-v1',JSON.stringify(state.runs));return true;}catch{return false;}}
function download(name,value,type){const u=URL.createObjectURL(new Blob([value],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function saveDraft(){try{draftSlots[state.slot]=copy(state.draft);localStorage.setItem('cymatyx-design-trial-v1',JSON.stringify({slots:draftSlots,slot:state.slot,assign:state.assign,baseline:state.baseline}));localStorage.setItem('cymatyx-design-draft-v1',JSON.stringify(state.draft));state.saved=true;state.dirty=false;message('Draft saved in this browser.');}catch{download('Cymatyx-demo-draft.json',JSON.stringify(state.draft,null,2),'application/json');message('Browser storage unavailable. Draft downloaded.');}}
function changeTune(k,v){state.tune[k]=v;if(k==='beat'||k==='carrier'){state.manual=true;state.mode='Manual';}if(state.run)state.run.changes.push({s:Math.floor((Date.now()-state.run.start)/1000),key:k,value:v});}
function startDemo(){
 if(state.run)return;draftSlots[state.slot]=copy(state.draft);const arm=state.armed?(state.assign==='Random A/B'?(Math.random()<.5?'A':'B'):state.slot):'—';state.follow=true;state.run={start:Date.now(),name:applied().name,initial:copy(state.tune),arm,baseline:state.armed?state.baseline:0,note:'',rating:'',draft:state.armed?copy(draftSlots[arm]):null,changes:[]};
 state.reply='The demo input supplies example readings. '+applied().rule+'.';message('Demo running. Audio and light playback are disabled.');
}
function liveRecord(){const r=state.run;return {id:'live',name:r.draft?.name||r.name,arm:r.arm,kind:'Live',day:'This demonstration',length:Math.max(1,Math.floor((Date.now()-r.start)/1000)),valid:.9,baseline:null,bpm:72,sqi:.86,score:!!r.draft,light:null,note:r.note,rating:r.rating,tune:r.initial,changes:r.changes};}
function stopDemo(){
 if(!state.run)return;const r=state.run,length=Math.max(1,Math.floor((Date.now()-r.start)/1000)),partial=length<30;
 const row={id:'demo-'+r.start,name:r.draft?.name||r.name,arm:r.arm,scoreBaselineSeconds:r.baseline,kind:partial?'Partial':'Completed',length,valid:partial?0:.9,baseline:!partial&&r.draft&&r.baseline&&length>r.baseline?73:null,bpm:partial?null:72,rmssd:partial?null:38,sqi:partial?null:.86,light:null,score:!!r.draft,note:r.note,rating:r.rating,day:'This demonstration',tune:r.initial,changes:r.changes,snapshot:r.draft};
 state.run=null;state.runs.unshift(row);state.record=row.id;state.cursor=length;state.compare='';persistRuns();state.reply='Session ended. The demonstration run is in the notebook.';message('Session stopped. Demo run added to Experiments.');
}
function exportRun(kind){
 const r=state.record==='live'&&state.run?liveRecord():state.runs.find(x=>x.id===state.record)||state.runs[0];
 if(kind==='json')download('illustrative-run.json',JSON.stringify({illustrative:true,...r},null,2),'application/json');
 else{let rows=['illustrative,seconds,pulse_bpm,coherence,beat_hz,carrier_hz'];for(let t=0;t<=r.length;t++){rows.push(['true',t,...['pulse','coherence','beat','carrier'].map(k=>series(r,k,t)??'')].join(','));}download('illustrative-biometrics.csv',rows.join('\r\n'),'text/csv');}
}
function setKey(t,v,replace){
 let l=layer();if(replace)l.points.splice(state.key,1);
 l.points=l.points.filter(k=>k[0]!==t);l.points.push([t,v]);l.points.sort((a,b)=>a[0]-b[0]);state.key=l.points.findIndex(k=>k[0]===t);state.dirty=true;
}
function handle(act,v){
 switch(act){
 case 'nav': navigate(v);return;
 case 'look': state.look=v;break;
 case 'browse': state.browse=+v;break;
 case 'apply': apply(state.browse);message('Applied '+applied().name+'.');break;
 case 'start':startDemo();break;
 case 'stop':stopDemo();break;
 case 'editPreset':proposeDraft(draftFor(state.browse));return;
 case 'confirmDraft':dialog.close();if(nextDraft)pickDraft(nextDraft);nextDraft=null;return;
 case 'auto':changeTune('carrier',200);changeTune('beat',7.83);state.manual=false;state.mode='Adaptive';message('Adaptive Relaxation targets restored for this demo.');break;
 case 'routing':modal('Signal routing','<ol><li>Sample camera → optical pulse, RMSSD, coherence and SQI.</li><li>'+esc(applied().rule)+'. Manual carrier and beat override the base targets.</li><li>Base synth + score → session output. Screen uses its own enable state.</li><li>The standalone recording player has a separate transport and output path.</li></ol>');return;
 case 'roiCsv':{let rows=['illustrative,frame,region,r,g,b'];for(let i=0;i<30;i++)for(const [j,n] of ['forehead','left cheek','right cheek'].entries())rows.push(['true',i,n,109+j,Math.round(93+j+2*Math.sin(i/6)),88+j].join(','));download('illustrative-roi-samples.csv',rows.join('\r\n'),'text/csv');return;}
 case 'advanced':modal('Feedback controls',num('Coupling (rad/s)','coupling',state.coupling,0,12)+num('Coherence gate (%)','threshold',state.threshold,0,100)+'<p>Illustrative controls. Values change this demo mapping only.</p>');return;
 case 'close':dialog.close();return;
 case 'segment':state.segment=+v;state.lane=state.key=0;break;
 case 'lane':state.lane=+v;state.key=0;break;
 case 'key':state.key=+v;break;
 case 'addSegment':state.draft.segments.push({name:'Segment '+(state.draft.segments.length+1),seconds:20,tracks:[{name:'Stereo voice',kind:'Audio',rate:4,points:[[0,.3],[20,.6]]}]});state.segment=state.draft.segments.length-1;state.key=state.lane=0;state.dirty=true;break;
 case 'earlier':{let i=state.segment;if(!i){message('This segment is already first.');return;}const [s]=state.draft.segments.splice(i,1);state.draft.segments.splice(i-1,0,s);state.segment--;state.dirty=true;break;}
 case 'addTrack':seg().tracks.push({name:v==='Audio'?'Stereo voice':'Harmonic rosette',kind:v,rate:v==='Audio'?4:.25,points:[[0,.25],[seg().seconds,.7]]});state.lane=seg().tracks.length-1;state.key=0;state.dirty=true;break;
 case 'addKey':{const ts=[0,...layer().points.map(k=>k[0]),seg().seconds].sort((a,b)=>a-b);let a=0,b=0;for(let i=1;i<ts.length;i++)if(ts[i]-ts[i-1]>b-a){a=ts[i-1];b=ts[i];}setKey((a+b)/2,.5,false);break;}
 case 'removeKey':if(layer().points.length<2){message('Keep one point to define the envelope.');return;}layer().points.splice(state.key,1);state.key=0;state.dirty=true;break;
 case 'save':saveDraft();break;
 case 'arm':state.armed=!state.armed;message(state.armed?'Draft armed for the next start.':'Next start uses the base instrument.');break;
 case 'ai':modal('Proposed AI draft workflow','<p>This offline sketch maps a description to a supported example. It does not contact a model. Review the resulting draft before arming it.</p><form id="ai"><label>Session description<textarea required placeholder="Try gentle hand pacing or an optical pulse mirror"></textarea></label><button class="primary">Preview proposed draft</button></form>');return;
 case 'trial':modal('Trial setup',select('Edit score slot','slot',state.slot,[['A','Score A'],['B','Score B']])+select('Next assignment','assign',state.assign,[['Fixed','Use edited slot'],['Random A/B','Randomize A/B']])+num('Instrument-only baseline (s)','baseline',state.baseline,0,600)+'<p>Arming is optional. The assigned score is copied at start. Save draft to remember both slots and these settings.</p>');return;
 case 'importDraft':modal('Import a prototype draft','<label>Demo JSON file<input id="importFile" type="file" accept=".json,application/json"></label><p>Accepts this prototype’s exported draft format. A valid import opens for inspection and clears arming.</p>');return;
 case 'follow':state.follow=!state.follow;break;
 case 'draftJson':download('illustrative-draft.json',JSON.stringify({illustrative:true,draft:state.draft},null,2),'application/json');return;
 case 'record':state.record=v;state.cursor=0;state.compare='';break;
 case 'endCursor':if(state.record==='live')state.follow=true;state.cursor=state.record==='live'&&active()?liveRecord().length:(state.runs.find(r=>r.id===state.record)||state.runs[0]).length;break;
 case 'annotate':message(state.record==='live'?'Observation attached to this live demo.':persistRuns()?'Observation saved in this browser.':'Observation retained for this visit.');break;
 case 'export':exportRun(v);return;
 case 'study':state.study=+v;break;
 case 'useStudy':{const s=studies[state.study],d=draftFor(s.preset);d.sources=[s.source+' · '+s.status];proposeDraft(d);return;}
 }
 render();
}
function setValue(k,v,refresh=true){
 const r=state.record==='live'&&state.run?liveRecord():state.runs.find(x=>x.id===state.record)||state.runs[0];
 if(k==='slot'){draftSlots[state.slot]=copy(state.draft);state.slot=v;state.draft=copy(draftSlots[v]);state.segment=state.lane=state.key=0;state.dirty=true;render();}
 else if(k==='assign')state.assign=v;
 else if(k==='baseline')state.baseline=+v;
 else if(k.startsWith('tune-'))changeTune(k.slice(5),Number(v));
 else if(k==='draftName'){state.draft.name=v.trim()||'Untitled draft';state.dirty=true;}
 else if(k==='rate'){layer().rate=+v;state.dirty=true;}
 else if(k==='seconds'){const s=seg(),ratio=+v/s.seconds;for(const t of s.tracks)for(const p of t.points)p[0]=Math.round(p[0]*ratio*1000)/1000;s.seconds=+v;state.dirty=true;}
 else if(k==='kt'||k==='kv'){const [t,value]=layer().points[state.key];setKey(k==='kt'?+v:t,k==='kv'?+v:value,true);}
 else if(k==='note'||k==='rating'){if(r.id==='live')state.run[k]=v;else r[k]=v;return;}
 else if(['compare','method','brain','provider','voice','screen'].includes(k))state[k]=v;
 else if(['cursor','coupling','threshold'].includes(k)){state[k]=+v;if(k==='cursor')state.follow=false;}
 if(refresh)render();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(b){handle(b.dataset.do,b.dataset.v);const n=shell.querySelector('button[data-do="'+b.dataset.do+'"][data-v="'+CSS.escape(b.dataset.v||'')+'"]');if(n&&!dialog.open&&b.dataset.do!=='nav')n.focus({preventScroll:true});return;}
 const graph=e.target.closest('#automation');if(graph){const box=graph.getBoundingClientRect();let x=((e.clientX-box.left)/box.width*600-30)/540,y=(90-(e.clientY-box.top)/box.height*112)/76;setKey(Math.round(Math.max(0,Math.min(1,x))*seg().seconds*10)/10,Math.round(Math.max(0,Math.min(1,y))*100)/100,false);render();}
});
let pressed=false,pendingShell=null;
function flushChange(){
 if(pressed||!pendingShell)return;
 const old=pendingShell;pendingShell=null;if(old!==shell.firstElementChild)return;
 const focus=document.activeElement;
 const identity=focus?.closest('#shell')?['data-set','data-do','data-v','type','aria-label','id'].filter(k=>focus.hasAttribute(k)).map(k=>'['+k+'="'+CSS.escape(focus.getAttribute(k))+'"]').join(''):null;
 render();if(identity)shell.querySelector(identity)?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',()=>{pressed=true;},true);
document.addEventListener('pointerup',()=>{pressed=false;setTimeout(flushChange,0);},true);
document.addEventListener('pointercancel',()=>{pressed=false;setTimeout(flushChange,0);},true);
document.addEventListener('change',e=>{
 const el=e.target,k=el.dataset.set;if(!k)return;if(!el.checkValidity()){el.reportValidity();return;}
 setValue(k,el.value,false);
 if(el.closest('dialog')||k==='note'||k==='rating')return;
 pendingShell=shell.firstElementChild;setTimeout(flushChange,0);
});
document.addEventListener('input',e=>{if(e.target.id==='searchRefs'){state.query=e.target.value;document.querySelector('#refs').innerHTML=studyList();}});
document.addEventListener('submit',e=>{
 if(e.target.id==='coach'){e.preventDefault();const s=document.querySelector('#question').value.toLowerCase();state.reply=/signal|pulse|sqi|heart/.test(s)?(active()?'Sample pulse 72 BPM, RMSSD 38 ms, SQI 0.86.':'Demo camera is idle. Start a session to inspect sample readings.'):'Applied '+applied().name+' · '+state.tune.carrier+' Hz carrier, '+state.tune.beat+' Hz beat. '+applied().rule+'.';render();document.querySelector('#question')?.focus();}
 if(e.target.id==='ai'){e.preventDefault();const s=e.target.querySelector('textarea').value.toLowerCase();const i=/hand|somatic|tension/.test(s)?3:/octave|double/.test(s)?4:/coherence|gate/.test(s)?1:/orbit/.test(s)?2:0;nextDraft=draftFor(i);modal('Inspect proposed draft','<h3>'+esc(nextDraft.name)+'</h3><p>'+esc(recipes[i].note)+'</p>'+term('Proposed layers','Harmonic Box X + cortical spiral')+term('Timing','30 s opening + 15 s resolve')+'<p>Accepting replaces the editor draft and clears next-session arming. The running session continues.</p>'+btn('Use proposed draft','confirmDraft','','primary'));}
});
setInterval(()=>{const c=document.querySelector('#clock');if(c&&state.run)c.textContent=clock(Math.floor((Date.now()-state.run.start)/1000));if(state.run&&state.space==='Experiments'&&state.record==='live'&&state.follow&&!document.activeElement?.matches('[data-set="cursor"]')){state.cursor=liveRecord().length;const line=document.querySelector('.timeline');if(line)line.outerHTML=timeline(liveRecord());}},500);
document.addEventListener('change',async e=>{
 if(e.target.id!=='importFile'||!e.target.files[0])return;
 try{
  const payload=JSON.parse(await e.target.files[0].text()),d=payload.draft;
  const validTrack=(t,s)=>t&&typeof t.name==='string'&&['Audio','Visual'].includes(t.kind)&&Number.isFinite(t.rate)&&t.rate>=.01&&t.rate<=240
   &&Array.isArray(t.points)&&t.points.length&&t.points.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=s.seconds&&p[1]>=0&&p[1]<=1&&(!i||p[0]>t.points[i-1][0]));
  if(!payload.illustrative||!d||typeof d.name!=='string'||!Array.isArray(d.sources)||!d.sources.every(x=>typeof x==='string')||!Array.isArray(d.segments)||!d.segments.length
   ||!d.segments.every(s=>s&&typeof s.name==='string'&&Number.isFinite(s.seconds)&&s.seconds>=1&&s.seconds<=600&&Array.isArray(s.tracks)&&s.tracks.length&&s.tracks.every(t=>validTrack(t,s))))throw Error('Choose a valid exported prototype draft.');
  dialog.close();proposeDraft(d);
 }catch(error){message(error.message);}
});
render();
