'use strict';
const spaces = ['Experience','Instrument','Composer','Experiments','Research','Settings'];
const recipes = [
 {name:'Pulse mirror', group:'Pulse feedback', carrier:128, beat:4, field:.25, rule:'Optical pulse → envelope & luminance', note:'Map the optical pulse to tone amplitude and field brightness.'},
 {name:'Coherence composition',group:'Threshold gate',carrier:200,beat:7.83,field:.1,rule:'Coherence → upper harmonics',note:'Upper harmonics enter as coherence crosses the selected threshold.'},
 {name:'Slow orbit',group:'Paired motion',carrier:128,beat:2,field:.125,rule:'Beat clock → orbital motion',note:'Compare a two-hertz audio beat with a slower circular guide.'},
 {name:'Tension and release',group:'Somatic pacing',carrier:174,beat:6,field:.1,rule:'Calibrated pace → hand cue',note:'Follow tension and release cues while breathing normally.'},
 {name:'Fundamental and octave',group:'Harmonic pairing',carrier:220,beat:1,field:2,rule:'Audio beat → 2× visual rate',note:'Explore one audio beat paired with two field cycles.'}
];
const seedDraft = () => ({name:'Coupled contours',base:0,sources:[],segments:[
 {name:'Opening',seconds:30,tracks:[{name:'Harmonic Box X',kind:'Audio',rate:4,points:[[0,.12],[7,.74],[18,.5],[30,.8]]},{name:'Cortical spiral',kind:'Visual',rate:.25,points:[[0,.18],[15,.78],[30,.42]]}]},
 {name:'Resolve',seconds:15,tracks:[{name:'Tone release',kind:'Audio',rate:2,points:[[0,.65],[15,.08]]}]}]});
const studies=[
 {name:'Rhythmical muscle tension',freq:.1,modality:'Somatic',status:'Human study',source:'Vaschillo et al. · Rhythmical skeletal muscle tension',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC3094735/',summary:'A cited study of rhythmic skeletal muscle tension and cardiovascular oscillations. The prototype recipe uses a pacing cue; muscle force is not measured.',preset:3},
 {name:'Independent visual octave',freq:2,modality:'Visual',status:'Design example',source:'Cymatyx · Fundamental and octave recipe',url:'',summary:'A visual control-rate example drawn from the shipped frequency bank. The relationship describes the selected stimulus.',preset:4},
 {name:'Pulse mirror envelope',freq:4,modality:'Audio',status:'Experimental',source:'Cymatyx · Pulse mirror recipe',url:'',summary:'The 4 Hz beat is a preset parameter. Optical pulse is a separate modulation source, with no demonstrated outcome attached.',preset:0}];
const seedRuns=()=>[
 {id:'study-3',name:'Coupled contours',arm:'A',kind:'Completed',length:152,valid:.92,baseline:73,bpm:70,rmssd:39,sqi:.87,light:.11,score:true,note:'',rating:'',day:'Sample day 2'},
 {id:'study-2',name:'Uncoupled comparison',arm:'B',kind:'Completed',length:146,valid:.84,baseline:72,bpm:71,rmssd:35,sqi:.81,light:.14,score:true,note:'',rating:'',day:'Sample day 1'},
 {id:'study-1',name:'Pulse mirror',arm:'—',kind:'Partial',length:18,valid:0,baseline:null,bpm:null,rmssd:null,sqi:null,light:null,score:false,note:'Camera acquisition ended early.',rating:'',day:'Sample day 1'}];
const paths={Experience:'M3 13h4l3-8 4 14 3-10 2 4h2',Instrument:'M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4m-6 3v4',Composer:'M3 5h18M3 12h18M3 19h18M6 3v4m9 3v4m-6 3v4',Experiments:'M8 3h8m-6 0v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M8 16h8',Research:'M3 4q5-1 9 2 4-3 9-2v14q-5-1-9 2-4-3-9-2zm9 2v14',Settings:'M4 6h16M4 12h16M4 18h16m-11-14v4m8 2v4m-6 2v4',brand:'M2 14l5-9 5 14 5-14 5 9M4 17l3-5 5 9 5-9 3 5',arrow:'M5 12h14m-5-5 5 5-5 5',wave:'M2 12c3 0 3-8 6-8s3 16 6 16 3-8 8-8',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'};
function icon(k){return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[k]||paths.wave)+'"/></svg>'}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const copy=x=>JSON.parse(JSON.stringify(x));
const clock=n=>Math.floor(n/60).toString().padStart(2,'0')+':'+Math.floor(n%60).toString().padStart(2,'0');
const btn=(t,act,v='',cls='')=>'<button type="button" class="'+cls+'" data-do="'+act+'" data-v="'+esc(v)+'">'+t+'</button>';
const opt=(v,items)=>items.map(([id,t])=>'<option value="'+esc(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('');
const select=(label,act,v,items)=>'<label>'+label+'<select data-set="'+act+'">'+opt(v,items)+'</select></label>';
const num=(label,act,v,min,max,step='any')=>'<label>'+label+'<input type="number" data-set="'+act+'" value="'+esc(v)+'" min="'+min+'" max="'+max+'" step="'+step+'" required></label>';
const group=(title,content,cls='')=>'<section class="slab '+cls+'"><h2>'+title+'</h2>'+content+'</section>';
function trace(seed=1,variant='pulse',n=130){
 let a=[];for(let i=0;i<n;i++){let u=i/(n-1),p=(u*5+seed*.076)%1;
 let y=variant==='pulse'?(.22+ .67*Math.exp(-Math.pow((p-.27)/.09,2))+.16*Math.exp(-Math.pow((p-.52)/.13,2))):.51+.22*Math.sin(u*8+seed)+.12*Math.sin(u*21+seed);
 a.push((u*300).toFixed(1)+','+(44-40*y).toFixed(1));}
 return '<svg class="trace" viewBox="0 0 300 46" preserveAspectRatio="none" role="img" aria-label="Illustrative '+variant+' trace"><path d="M0 12h300M0 30h300" stroke="#433c4e" stroke-dasharray="2 6"/><polyline points="'+a.join(' ')+'" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>';
}
function membrane(seed){
 let lines='';for(let j=0;j<85;j++){let r=.11+j/98,pts=[];for(let i=0;i<=220;i++){let t=i*Math.PI/110,k=3+seed%3;
 let a=1+.16*Math.cos(k*t+.65*r)+.12*Math.sin(2*t-2.2*r);
 let x=400+340*r*a*Math.cos(t),y=178+111*r*a*Math.sin(t)-50*Math.sin(3*t+4.2*r+seed*.31)*r-22*Math.cos(7*r);
 pts.push(x.toFixed(1)+','+y.toFixed(1));}lines+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+(j%22===0?'#edbd86':'hsl('+(264+j*.23)+' 78% '+(68+j*.2)+'%)')+'" opacity="'+(.30+j*.006)+'" stroke-width="'+(j%22===0?'1.5':'.85')+'"/>';}
 return '<svg class="membrane" viewBox="0 0 800 355" role="img" aria-label="Static layered resonance contours">'+lines+'</svg>';
}
const fields=recipes.map((_,i)=>membrane(i));
