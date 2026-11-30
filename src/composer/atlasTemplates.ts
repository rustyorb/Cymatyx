import {currentAtlas,findingSource} from '../research/catalog';
import {originalTemplates} from '../research/exchange';
import {templateRefs,type Template} from '../research/quantities';
import {parseProtocol,track,type Track,type Segment,type Source,type Protocol} from './protocol';

export type Capability='Executable'|'Research only'|'Hardware dependent'|'Unsupported';
export interface Implementation {status:Capability;detail:string;scores:Protocol[];displayTest?:boolean}
const unavailable:Record<string,[Capability,string]>={
  'TPL-01':['Research only','Clinical seizure-provocation exposure. Archived documentation only.'],
  'TPL-09':['Hardware dependent','Requires a characterized shaker and a chair or bed.'],
  'TPL-10':['Hardware dependent','Requires a calibrated subwoofer and measured room response.'],
  'TPL-13':['Research only','The file supplies examples and a divisor, without the organism list, input convention or arrangement required to reconstruct the sequence.'],
  'TPL-14':['Unsupported','Individual pitch matching and a tunable spectral notch are unavailable in the score engine.'],
  'TPL-18':['Hardware dependent','The proposed counterbalanced three-modality comparison requires a calibrated haptic condition.'],
  'TPL-19':['Unsupported','The requested three-arm allocation, pink-noise embedding and silent instrument control are unavailable in the two-slot score experiment.'],
  'TPL-25':['Hardware dependent','Requires instrumented insoles and individual plantar thresholds.'],
  'TPL-26':['Hardware dependent','Requires a controllable haptic actuator and a tremor observation.'],
  'TPL-27':['Hardware dependent','Requires a four-motor band with independently addressable outputs.'],
  'TPL-30':['Unsupported','Month-long scheduling and the numerical staircase are unspecified or unavailable.'],
};
export function templateSource(t:Template):Source{
  return {document:'Atlas v2 · compositions.json',reference:t.id+' · '+t.name,status:'Template grade '+t.ev+' · supplied concept'};
}
function voice(carrier:number,binaural=0,params:Record<string,number>={},id='voice'){
  const t=track('audio',id);
  t.name=id;t.params={...t.params,carrier,binaural,depth:0,gain:.18,...params};return t;
}
function light(rate:number,gain=.20){
  const t=track('visual','field');t.name='Screen field';t.geometry='uniform';t.color='#ffffff';
  Object.assign(t.params,{rate,gain,depth:1,movement:0});return t;
}
function segment(id:string,duration:number,...tracks:Track[]):Segment{return {id,name:id,duration,tracks};}
export function implementTemplate(t:Template):Implementation{
  const scores:Protocol[]=[];
  if(!originalTemplates.includes(t))return {status:'Research only',detail:'Imported concept awaiting an explicit engine mapping.',scores};
  if(unavailable[t.id]){const [status,detail]=unavailable[t.id];return {status,detail,scores};}
  if(t.id==='TPL-24')return {status:'Executable',detail:'Measure frame cadence with the display timing diagnostic. No light stimulus is generated.',displayTest:true,scores};
  const byId=new Map(currentAtlas().map(r=>[r.id,r]));
  const sources=[templateSource(t),...templateRefs(t).map(id=>findingSource(byId.get(id)!))];
  function score(segments:Segment[],variant=''){
    scores.push(parseProtocol(JSON.stringify({version:1,name:t.name+(variant?' · '+variant:''),sources,segments,sequence:segments.map(s=>s.id)})));
  }
  const one=(layer:Track,variant='')=>score([segment('Study',t.sec,layer)],variant);
  const number=(key:string)=>{const n=t.app[key];if(typeof n!=='number')throw Error(t.id+' missing numeric '+key);return n;};
  let detail='';
  switch(t.id){
    case 'TPL-02':
      score(Array.from({length:6},(_,i)=>segment((8+i)+' Hz',t.sec/6,light(8+i))),'rate scan');
      for(let hz=8;hz<=13;hz++)one(light(hz),hz+' Hz');
      detail='The scan divides the supplied duration equally among six screen rates. Individual rates are also available for subjective selection. Save the preferred score to your library. EEG confirmation requires a separate sensor.';break;
    case 'TPL-03':
      one(voice(number('carrier'),number('beat')),'binaural');
      one(voice(number('carrier'),0,{monaural:number('beat')}),'monaural');
      detail='Two matched-duration scores compare interaural and within-ear beating.';break;
    case 'TPL-04':{
      const a=voice(number('carrier'),number('beat'));
      a.automation.gain=[{at:t.sec-number('ramp_out_s'),value:a.params.gain},{at:t.sec,value:0}];
      one(a);detail='The score fades its stereo pair during the final five minutes. Use Visual output off for a dark field; system brightness is manual.';break;
    }
    case 'TPL-05':one(voice(number('carrier'),number('beat')));detail='Independent left and right carriers implement the app beat.';break;
    case 'TPL-06':{
      const a=voice(220,0,{rate:40,depth:1}),v=light(40);v.minDisplayHz=120;
      score([segment('Combined',t.sec,a,v)]);detail='Full-depth 40 Hz AM on an authored 220 Hz carrier. The screen layer requires measured cadence of 120 Hz; slower displays play the audio portion only. This screen-specific layer is excluded from LED encoding. Screen gain is relative.';break;
    }
    case 'TPL-07':one(voice(0,0,{rate:number('bpm')/60*10,noise:1,packetPulses:1,packetRest:9}));
      detail='One short broadband click per cadence beat, using ten packet slots per beat.';break;
    case 'TPL-08':{
      const hz=number('default_bpm')/60,v=light(hz),a=voice(196,0,{rate:hz,depth:.7});
      a.modulation=[{source:{signal:'pulse'},parameter:'gain',amount:.04}];score([segment('Pace',t.sec,a,v)]);
      detail='Uses the supplied six breaths/min default (5 s in, 5 s out) with an optical pulse route. The separate 10 s in / 10 s out field implies three breaths/min. Use the existing resonance sweep for individual calibration.';break;
    }
    case 'TPL-11':
      for(const hz of [528,440])score([segment('Phrase',t.sec,...[1,1.25,1.5].map((k,i)=>voice(hz*k,0,{gain:.055},'partial '+(i+1))))],hz+' Hz');
      detail='The same synthesized chord and duration in each condition. This adaptation uses tones; the piano performance and cortisol assay belong to the research description.';break;
    case 'TPL-12':
      score((t.app.carriers as string[]).map(id=>segment(id,number('per_s'),voice(byId.get(id)!.row!.f!))));
      detail='Uses all twelve referenced carriers for 180 s each (2,160 s). The source separately declares 1,980 s.';break;
    case 'TPL-15':one(voice(220,number('beat')));detail='Audio-only adaptation using the supplied beat and an authored 220 Hz carrier. No perioperative outcome is measured.';break;
    case 'TPL-16':
      score([segment('AM chord',t.sec,...[196,246.94,293.66].map((f,i)=>voice(f,0,{rate:number('env'),depth:number('depth_pct')/100,gain:.055},'partial '+(i+1))))]);
      detail='A synthesized chord provides the musical bed for full-depth AM.';break;
    case 'TPL-17':one(light(number('freq')));detail='Uniform white screen field at the app frequency. Relative display gain carries no calibrated luminance.';break;
    case 'TPL-20':{
      const a=voice(220,8);a.automation.binaural=[{at:0,value:8},{at:t.sec/2,value:8.5},{at:t.sec,value:7.5}];
      one(a);detail='Authored 8 Hz reference with a linear ±0.5 Hz variation. Record perceived fade time in the session notes.';break;
    }
    case 'TPL-21':{
      const a=voice(number('carrier_from'),number('beat_hold'));a.automation.carrier=[{at:t.sec,value:number('carrier_to')}];
      one(a);detail='Carrier slides linearly while interaural separation stays fixed.';break;
    }
    case 'TPL-22':
      for(const phase of [0,180])one(voice(400,4,{carrierPhaseR:phase}),phase+' degrees');
      detail='Compares right-ear carrier starting phase on a 400 Hz / 4 Hz pair. Headphone playback does not sum the channels into an acoustic null.';break;
    case 'TPL-23':
      score([segment('Stack',t.sec,...[400,404,408].map((f,i)=>voice(f,4,{gain:.06},'pair '+(i+1))))]);
      detail='Three stereo pairs share a 4 Hz difference. This is a three-layer adaptation of the cited patent.';break;
    case 'TPL-28':one(voice(200,4));detail='A 90-minute score with an authored 200 Hz carrier and 4 Hz difference. The source gives duration only.';break;
    case 'TPL-29':
      for(const hz of [7,16,8,14])one(voice(300,hz),hz+' Hz');
      detail='Four separate study rates on a common authored 300 Hz carrier. Choose two conditions for a randomized comparison.';break;
    default:return {status:'Unsupported',detail:'No production mapping is available.',scores};
  }
  return {status:'Executable',detail,scores};
}
