export type Scalar=string|number|null;
export type Unit='Hz'|'kHz'|'nm'|'lx'|'cd/m²'|'dBA'|'dB SPL'|'dB SL'|'dB'|'m/s²'|'mW/cm²'|'W/cm²'|'µT'|'V'|'mm'|'cm²'|'°'|'cycles'|'fraction'|'%'|'s'|'ms'|'min'|'h'|'breaths/min'|'beats/min'|'log scale'|'layers'|'unspecified';
const dimensions={
  Hz:'frequency',kHz:'frequency',nm:'wavelength',lx:'illuminance','cd/m²':'luminance',dBA:'sound level','dB SPL':'sound level','dB SL':'sensation level',dB:'level difference',
  'm/s²':'acceleration','mW/cm²':'intensity','W/cm²':'intensity','µT':'magnetic flux density',V:'voltage',mm:'displacement','cm²':'area','°':'angle',
  cycles:'count',layers:'count',fraction:'ratio','%':'ratio',s:'duration',ms:'duration',min:'duration',h:'duration','breaths/min':'respiratory rate','beats/min':'cadence',
  'log scale':'source scale',unspecified:'unspecified',
} as const satisfies Record<Unit,string>;
interface Measurement {field:string;unit:Unit;value:Scalar}
export interface Quantity extends Measurement {dimension:typeof dimensions[Unit]}
function typed(m:Measurement):Quantity{return {...m,dimension:dimensions[m.unit]};}
export interface AtlasRow {
  unit?:Unit;id:string;f:number|null;lo?:number;hi?:number;lbl:string;role:string;mod:string;eff:string;dom:string;pol:string;g:string;con:string;
  src:string[];prov:string;orig:string;del:Record<string,string>;meta:boolean;safe:string[];
  car?:number|null;beat?:number|null;env?:number|null;duty?:number;wf?:string;exp?:Record<string,Scalar>;
}
export interface Template {
  id:string;name:string;ev:string;pol:string;hw:string;sec:number;research:unknown;app:Record<string,unknown>;rows?:string[];
  [field:string]:unknown;
}
export const templateRefs=(t:Template)=>[...new Set([...(t.rows??[]),...(Array.isArray(t.app.carriers)?t.app.carriers:[])])] as string[];
const unitsById:Record<string,Unit>={P003:'dBA',P004:'dBA',P005:'m/s²',P006:'m/s²',P007:'mW/cm²',P010:'µT',K660:'nm'};
function exposureUnit(key:string,value:Scalar):Unit{
  const s=String(value);
  switch(key){
    case 'spl':return /SL/.test(s)?'dB SL':/ambient/.test(s)?'dB':'dB SPL';
    case 'int':return /mW/.test(s)?'mW/cm²':/W/.test(s)?'W/cm²':'unspecified';
    case 'dur':return /^\d+(?:[-–]\d+)?\s*s\b/.test(s)?'s':/^\d+(?:[-–]\d+)?\s*m\b/.test(s)?'min':/^\d+(?:[-–]\d+)?\s*h\b/.test(s)?'h':'unspecified';
    case 'duty':return typeof value==='number' && value<=1?'fraction':'unspecified';
    default:return ({lux:'lx',lum:'cd/m²',fov:'°',prf:'Hz',amp:'mm',v:'V',b:'µT',accel:'m/s²',limit:'m/s²',cyc:'cycles',burst:'ms',area:'cm²',depth:'%'} as Record<string,Unit>)[key]??'unspecified';
  }
}
export function quantities(r:AtlasRow):Quantity[]{
  const primary=(r.unit && Object.hasOwn(dimensions,r.unit)?r.unit:undefined)??(Object.hasOwn(unitsById,r.id)?unitsById[r.id]:undefined)??({
    'red flicker':'nm','NIOSH REL':'dBA','OSHA PEL':'dBA','ISO 2631 lower action':'m/s²','EU HAV action':'m/s²','FDA dx ultrasound':'mW/cm²','ICNIRP ELF public':'µT'
  } as Record<string,Unit>)[r.lbl]??(r.mod==='chromatic'?'nm':r.mod==='log'?'log scale':
    ['air','bin','photic','air+contact','contact','mech','transcranial','bone','AV','voice','respiration','endogenous','behaviour','vibro','vestibular','electrical','EEG-NF','EM','molecular'].includes(r.mod)?'Hz':'unspecified');
  const result:Measurement[]=[];
  for(const key of ['f','lo','hi','car','beat','env','duty'] as const){
    if(r[key]!=null)result.push({field:key,value:r[key],unit:key==='duty'?'fraction':['f','lo','hi'].includes(key)?primary:'Hz'});
  }
  for(const [key,value] of Object.entries(r.exp??{})){
    result.push({field:'exp.'+key,value,unit:exposureUnit(key,value)});
  }
  return result.map(typed);
}
export function quantityLabel(q:Quantity){
  return q.field+' · '+(q.value??'unspecified')+(q.unit==='unspecified'||q.value===null||typeof q.value==='string' && /[a-zA-Z%µ°]/.test(q.value)?'':' '+q.unit);
}
export function clinicalRecord(r:AtlasRow){
  return ['K012','K015','K018','K660','P009'].includes(r.id)||/SEIZURE_HIGH/.test(r.safe.join(' '))||/provocation|photoparoxysmal response/i.test(r.eff);
}
export function templateQuantities(t:Template):Quantity[]{
  const result:Measurement[]=[{field:'sec',value:t.sec,unit:'s'}];
  const units:Record<string,Unit>={beat:'Hz',carrier:'Hz',env:'Hz',freq:'Hz',beat_hold:'Hz',carrier_from:'Hz',carrier_to:'Hz',
    lum_pct:'%',depth_pct:'%',depth:'%',dur_s:'s',ramp_out_s:'s',per_s:'s',in_out_s:'s',refresh_min:'Hz',disable_on_60Hz:'Hz',
    phases:'°',max_layers:'layers',sweep:'Hz',max_default_min:'min',bpm:'beats/min',default_bpm:'breaths/min'};
  for(const [scope,params] of [['app',t.app],['research',t.research]] as const){
    if(!params||typeof params!=='object')continue;
    for(const [key,raw] of Object.entries(params)){
      for(const value of Array.isArray(raw)?raw:[raw]){
        if(typeof value==='number')result.push({field:scope+'.'+key,value,unit:units[key]??'unspecified'});
        else if(typeof value==='string'){
          // Capture only quantities with a written unit. Keep compound descriptions in the source object.
          const tokens=value.matchAll(/(\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?)\s*(cd\/m2|dB SL|dB SPL|dB|lux|Hz|deg|min\b|s\b|h\b|%)/gi);
          const explicit:Record<string,Unit>={'cd/m2':'cd/m²','db sl':'dB SL','db spl':'dB SPL',db:'dB',lux:'lx',hz:'Hz',deg:'°',min:'min',s:'s',h:'h','%':'%'};
          for(const m of tokens)result.push({field:scope+'.'+key,value:Number.isFinite(Number(m[1]))?Number(m[1]):m[1],unit:explicit[m[2].toLowerCase()]});
        }
      }
    }
  }
  return result.map(typed);
}
