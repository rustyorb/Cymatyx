import {implementTemplate} from './atlasTemplates';
import {originalTemplates} from '../research/exchange';
import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import {atlas,findingSource} from '../research/catalog';
import {parseProtocol,track,type Track,type Segment,type Protocol} from './protocol';

function audio(id:string,name:string,params:Record<string,number>,options:Partial<Track>={}):Track {
  const t=track('audio',id);
  return {...t,...options,name,params:{...t.params,binaural:0,depth:0,gain:.18,...params}};
}
function field(id:string,name:string,geometry:Track['geometry'],params:Record<string,number>,options:Partial<Track>={}):Track{
  const t=track('visual',id);
  return {...t,...options,name,geometry,params:{...t.params,gain:.35,...params}};
}
function scene(id:string,duration:number,...tracks:Track[]):Segment{return {id,name:id,duration,tracks};}
function ramp(parameter:string,duration:number,end:number){return {[parameter]:[{at:duration,value:end}]};}
function piece(name:string,family:string,guide:string,ids:string[],segments:Segment[],sequence=segments.map(s=>s.id)){
  const sources=ids.map(id=>findingSource(atlas.find(r=>r.id===id)!));
  const protocol=parseProtocol(JSON.stringify({version:1,name,sources,segments,sequence}));
  return {name,family,guide,protocol};
}
export const compositions=[
  piece('Ratchet Relay','Alertness','Count the four struck pulses and the two empty beats. The second voice works against that meter.',['osc-21'],[scene('Relay',48,
    audio('r','Four on, two off',{carrier:330,rate:8,packetPulses:4,packetRest:2,depth:.9},{shape:'pulse'}),
    audio('s','Counterweight',{carrier:495,rate:3,depth:.8,pan:.5},{shape:'triangle'}))]),
  piece('Vernier Ears','Stereo perception','Headphones separate two amplitude clocks. Listen for the moment their attacks line up again.',['field-8'],[scene('Alignment',60,
    audio('ear','Independent ear clocks',{carrier:180,rate:10,rightRateOffset:.5,rightPhase:90,depth:.9}))]),
  piece('Phantom Root','Harmonic perception','Listen for a low pitch shared by 220, 330 and 440 Hz. The score contains no 110 Hz voice.',['noise-ffr'],[scene('Missing fundamental',42,
    ...[220,330,440].map((f,i)=>audio('h'+i,'Partial '+(i+2),{carrier:f,gain:.14}))) ]),
  piece('Glass Temperament','Harmonic beating','A pure fifth slowly detunes against its drone. Listen for roughness in the upper partial.',['field-9'],[scene('Fifth opening',54,
    audio('root','Foundation',{carrier:200,monaural:200}),audio('upper','Drifting fifth',{carrier:300,monaural:300},{automation:ramp('carrier',54,306)}))]),
  piece('Nested Index','Memory exploration','A slow silent oscillator groups the fast tremolo into packets. Try recalling the grouping after listening. Memory effects are untested.',['field-213','osc-21'],[scene('Envelope groups',64,
    audio('slow','Grouping clock',{rate:5,gain:0}),audio('fast','Nested tremolo',{rate:40,depth:.85,carrier:410,gain:.17},{modulation:[{source:{layer:'slow'},parameter:'gain',amount:.13}]}))]),
  piece('Crossed Associations','Associative thinking','Follow the interval, then the moving shape. The visual oscillator bends one pitch while the other holds.',['osc-45','field-245'],[scene('Exchange',75,
    field('mesh','Slow harmonic mesh','harmonic',{rate:.24}),audio('anchor','Pitch anchor',{carrier:240}),audio('bent','Pitch from mesh',{carrier:360},{modulation:[{source:{layer:'mesh'},parameter:'carrier',amount:19}]}))]),
  piece('Unfinished Cadence','Creativity','An unchanging reference alternates with a wide FM gesture. Improvise a continuation during the return.',['field-245','osc-10'],[
    scene('Question',16,audio('q','Open interval',{carrier:196,monaural:98})),scene('Gesture',24,audio('g','FM arc',{carrier:294,rate:.22,fm:52,orbit:.04}))],['Question','Gesture','Question']),
  piece('Threshold Lantern','Noise exploration','Compare the faint tone alone with the same tone inside a rising noise floor. This is an informal listening comparison.',['noise-null','noise-ffr'],[
    scene('Tone alone',12,audio('target','Target',{carrier:580,gain:.045})),scene('Noise rises',25,audio('target','Target',{carrier:580,gain:.045}),audio('bed','Broadband bed',{noise:1,gain:.005},{automation:ramp('gain',25,.17)}))]),
  piece('Orbit Parallax','Spatial perception','Use headphones. Follow a moving near source against a quieter, stationary source on the left.',['field-284'],[scene('Orbit',60,
    audio('near','Moving source',{carrier:360,orbit:.055,itd:630,rate:2,depth:.4}),audio('far','Far landmark',{carrier:270,distance:2.4,pan:-.65}))]),
  piece('Threshold of Lock','Oscillator networks','Watch the order readout while three initially independent oscillators draw together as coupling rises.',['osc-12','osc-13'],[scene('Capture',60,
    ...[2,2.13,2.24].map((rate,i)=>audio('o'+i,'Clock '+(i+1),{rate,carrier:180+90*i,phase:i*120,depth:.85,gain:.13},{automation:ramp('coupling',48,4)})))]),
  piece('Irrational Garden','Nonharmonic synthesis','A triangle, saw and spiral evolve at incommensurate rates. Follow the shape through successive near-alignments.',['osc-15','osc-45'],[scene('Growth',72,
    audio('tri','Triangle',{rate:Math.SQRT2,carrier:217,depth:.65,evolution:.19},{shape:'triangle'}),audio('saw','Saw',{rate:Math.PI,carrier:317,depth:.55,evolution:.13},{shape:'saw'}),field('v','Spiral','fractal',{rate:.618,rotation:.08}))]),
  piece('Box in Amber','Historical methods','Two tones in each ear form the box. Compare the split visual regions as the binaural spacing widens.',['field-9','field-7'],[scene('Box expansion',50,
    audio('box','Harmonic Box X',{carrier:200,binaural:4},{box:true,automation:ramp('binaural',50,9)}),
    field('l','Amber left','interference',{rate:.8},{eye:'left',color:'#f5aa51'}),field('r','Violet right','interference',{rate:.8,phase:90},{eye:'right'}))]),
  piece('Paper Dream','Hypnagogia','A textured noise bed becomes a long-period amplitude wave as the upper tone fades. Compare impressions across the boundary.',['field-69','field-64'],[
    scene('Paper',24,audio('paper','Noise grain',{noise:.8,rate:3,depth:.65,carrier:165})),scene('Drift',60,audio('bed','Slow wash',{noise:.7,carrier:155,rate:.25,depth:.85}),audio('veil','Fading upper partial',{carrier:465},{automation:ramp('gain',55,0)}))]),
  piece('Double Horizon','Altered-state exploration','Track the binaural sweep against a slowly rotating interference field. Record what you perceive in Experiments.',['field-61','field-242'],[scene('Horizons',78,
    audio('bb','Moving difference',{carrier:190,binaural:4},{automation:{binaural:[{at:35,value:12},{at:78,value:4}]}}),field('h','Interference horizon','interference',{rate:.17,rotation:.28,scale:8}))]),
  piece('Pulse Engraver','Cardiac feedback','A measured optical pulse bends pitch around a steady center and expands the field. With no fresh pulse both return to base.',['pulse-1'],[scene('Pulse mirror',72,
    audio('etch','Pulse-engraved tone',{carrier:260},{modulation:[{source:{signal:'pulse'},parameter:'carrier',amount:16}]}),field('ring','Pulse geometry','harmonic',{rate:.1},{modulation:[{source:{signal:'pulse'},parameter:'scale',amount:1.4}]}))]),
  piece('Hand Bellows','Somatic pacing','Gently tense as the field brightens, release as it dims. Each cycle lasts ten seconds. Enable somatic voice cues in Session design to use the shared guide.',['pulse-10'],[scene('Tension and release',90,
    field('cue','Ten-second bellows','harmonic',{rate:.1,depth:1,movement:.03}),audio('reed','Reed swell',{carrier:196,rate:.1,depth:.9},{shape:'sine'}))]),
  piece('Open the Vault','Contingency feedback','A quiet opening can advance after 12 seconds if measured coherence reaches 65. Otherwise the full opening plays.',['pulse-4'],[
    {...scene('Listen',55,audio('gate','Quiet central tone',{carrier:196,gain:.09})),branch:{after:12,signal:'coherence',above:65,target:'Bloom'}},
    scene('Bloom',40,audio('bloom','Wide dyad',{carrier:196,monaural:98,orbit:.035}),field('b','Bloom','fractal',{rate:.19}))]),
  piece('Subharmonic Stair','Cognitive exploration','Compare an identical carrier at three modulation rates. Notice when separate pulses become a sustained texture.',['field-213','osc-44'],[10,20,40].map(rate=>scene(rate+' Hz',16,audio('step','Rate step',{rate,carrier:400,depth:.85})))) ,
  piece('Counterlight','Multimodal interference','Two independent regions drift through alignment. The left field also steers a tone across the headphones.',['field-49','field-189'],[scene('Two fields',55,
    field('left','Left lattice','interference',{rate:3,gain:.23},{eye:'left'}),field('right','Right lattice','harmonic',{rate:3.6,gain:.23},{eye:'right',color:'#f2a859'}),audio('tone','Field-following pan',{carrier:242},{modulation:[{source:{layer:'left'},parameter:'pan',amount:.6}]}))]),
  piece('Long Tide','Recovery exploration','One slow amplitude cycle takes about 33 seconds. Breathe naturally while following the slow change in texture.',['pulse-3'],[scene('Three tides',100,
    audio('tide','Slow spectral tide',{rate:.03,carrier:140,noise:.3,depth:.8}),field('t','Tide field','cortical',{rate:.03,depth:.85,movement:.018}))]),
  piece('Last Light','Sleep exploration','A descending chirp settles into a quiet fixed pitch, then fades. The score ends while the session transport remains yours to stop.',['field-71','field-68'],[
    scene('Descent',35,audio('c','Downward chirp',{carrier:315,chirp:-3.5,rate:.4,depth:.45})),scene('Ember',50,audio('e','Dimming ember',{carrier:192.5,rate:.25,depth:.5},{automation:ramp('gain',50,0)}))]),
  piece('Sideband Prism','Spectral exploration','Slow FM opens into an audible modulation spectrum while a second AM voice preserves the reference pitch.',['osc-10','osc-22'],[scene('Open spectrum',54,
    audio('fm','Expanding sidebands',{carrier:500,rate:72,fm:0},{automation:ramp('fm',50,90)}),audio('am','AM reference',{carrier:250,rate:36,depth:.65,pan:-.4}))]),
];
export const templateScores=originalTemplates.flatMap(t=>{
  const {detail,scores}=implementTemplate(t);
  return scores.map(protocol=>({name:protocol.name,protocol,family:'Atlas v2 · '+t.id,guide:detail}));
});
export const availableScores=[...compositions,...templateScores];
interface Shelf { entries:Record<string,Protocol> }
export const useShelf=create<Shelf>()(persist(()=>({entries:{}} as Shelf),{name:'cymatyx-score-shelf-v1'}));
export function saveScore(name:string,p:Protocol){
  const key=name.trim();
  if(!key)throw new Error('Enter a composition name.');
  const copy=parseProtocol(JSON.stringify({...p,name:key}));
  useShelf.setState(s=>({entries:{...s.entries,[key]:copy}}));
  return copy;
}
