import {useState} from 'react';
import {exportResearch,importResearch} from '../../research/exchange';
import {download} from './ExperimentLog';

export function ResearchTransfer({kind}:{kind:'atlas'|'compositions'}){
  const [message,report]=useState('');
  return <details><summary>{kind==='atlas'?'Atlas':'Composition template'} JSON exchange</summary>
    <p>Export the complete collection or add records from a compatible JSON file. Matching IDs are skipped. Conflicting IDs leave the collection intact.</p>
    <button onClick={()=>download('cymatyx-'+kind+'.json',JSON.stringify(exportResearch(kind),null,2),'application/json')}>Export {kind} JSON</button>
    <label>Import {kind} JSON<input type="file" accept=".json,application/json" onChange={async e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
      try{const n=importResearch(await file.text(),kind);report(n+' new records imported.');}catch(err){report(String(err));}
    }}/></label><output role="status">{message}</output></details>;
}
