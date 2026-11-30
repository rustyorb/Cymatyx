import {useEffect,useRef,useState} from 'react';
import {createField} from '../../composer/field';
import {displayClock,presentedFrame,useComposition} from '../../composer/state';
import {recordLight} from '../../composer/experiment';

export function ProtocolField({visible}:{visible:boolean}) {
  const run=useComposition(s=>s.run);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [error,setError]=useState('');
  const [gate,setGate]=useState('');
  useEffect(()=>{
    if(!run || !visible || !canvas.current) return;
    const surface=canvas.current;setGate('');
    let field:ReturnType<typeof createField>;
    try {field=createField(surface);setError('');} catch(e){setError(String(e));return;}
    const thumbnail=document.createElement('canvas');
    thumbnail.width=thumbnail.height=8;
    const ctx=thumbnail.getContext('2d',{willReadFrequently:true});
    let frame=0,previous=0;
    const intervals:number[]=[];
    function draw(now:number) {
      const time=displayClock.contextTime(),f=presentedFrame(time);
      if(previous){intervals.push(now-previous);if(intervals.length>30)intervals.shift();}
      const measured=intervals.length===30?Math.round(30000/intervals.reduce((a,b)=>a+b,0)):0;
      let suppressed=0;
      field.begin();
      if(f && run && f.index>=0) {
        const seg=run.protocol.segments.find(s=>s.id===run.protocol.sequence[f.index]);
        const age=time-f.time;
        for(const v of f.visuals) {
          const t=seg?.tracks.find(t=>t.id===v.id);
          if(t?.minDisplayHz && measured<t.minDisplayHz)suppressed=Math.max(suppressed,t.minDisplayHz);
          else if(t)field.draw(t,v,f.seconds+age,age);
        }
        if(ctx) {
          ctx.clearRect(0,0,8,8);ctx.drawImage(surface,0,0,8,8);
          const d=ctx.getImageData(0,0,8,8).data;
          let light=0;
          for(let i=0;i<d.length;i+=4)light+=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])*d[i+3]/255;
          recordLight(now,light/(64*255));
        }
      }
      if(previous && now-previous<150) displayClock.refreshMs=displayClock.refreshMs?displayClock.refreshMs*.9+(now-previous)*.1:now-previous;
      setGate(suppressed?'Screen layer waiting for '+suppressed+' displayed frames/s':'');
      previous=now;frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);field.close();displayClock.renderedAt=-Infinity;};
  },[run,visible]);
  if(!run || !visible)return null;
  return <><canvas ref={canvas} aria-label="Composed visual layers" style={{pointerEvents:'none',zIndex:1}}/>{gate && <span className="field-caption">{gate}</span>}{error && <span role="alert">{error}</span>}</>;
}
