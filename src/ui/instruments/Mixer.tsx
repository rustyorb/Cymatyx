import { useEffect, useState } from 'react';
import { useMix } from '../../synth/mixer';
import { SOUNDSCAPES } from '../../synth/soundscapes';

export function Mixer({stereo}:{stereo:AnalyserNode[]}) {
  const mix = useMix();
  const [peaks,setPeaks] = useState([0,0]);
  useEffect(() => {
    if (!stereo.length) {setPeaks([0,0]);return;}
    const buffer = new Float32Array(stereo[0].fftSize);
    const timer = setInterval(()=>setPeaks(stereo.map(channel=>{
      channel.getFloatTimeDomainData(buffer);
      let peak=0;
      for(const sample of buffer) peak=Math.max(peak,Math.abs(sample));
      return peak;
    })),100);
    return ()=>clearInterval(timer);
  },[stereo]);
  return <section className="module mixer"><div className="panel-title"><h2>Soundscape mixer</h2>
    <button className="btn-round" aria-pressed={mix.toneSolo} onClick={()=>useMix.setState({toneSolo:!mix.toneSolo})}>Solo synth</button></div>
    <div className="mix-grid">
    {[...SOUNDSCAPES,{id:'master',name:'Ambient master'}].map(({id,name})=>{
      const value = id==='master' ? mix.master : mix.levels[id]??0;
      return <label key={id}>{name}<output>{Math.round(value*100)}%</output>
        <input type="range" aria-label={name+' level'} min="0" max="1" step=".01" value={value}
          onChange={e=>{const v=e.target.valueAsNumber;useMix.setState(s=>id==='master'?{master:v}:{levels:{...s.levels,[id]:v}});}}/>
      </label>;
    })}
    <div className="stereo"><strong>Instrument output</strong>{peaks.map((p,i)=>{
      const db = 20*Math.log10(p);
      return <div key={i}><span>{i?'R':'L'}</span><meter aria-label={i?'Right peak':'Left peak'} min="-60" max="0" value={Math.max(-60,Math.min(0,db))}/><small>{p ? db.toFixed(0)+' dBFS' : '−∞'}</small></div>;
    })}</div></div>
  </section>;
}
