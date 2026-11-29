import { useEffect, useRef } from 'react';

/** Plot simultaneous left/right sample pairs on the rack's X/Y scope. */
export function StereoScope({ channels }: {channels: AnalyserNode[]}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    ctx.clearRect(0,0,el.width,el.height);
    if (channels.length !== 2) return;
    const [left,right] = channels;
    const l = new Float32Array(left.fftSize);
    const r = new Float32Array(right.fftSize);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let id = 0, last = -Infinity;
    function draw(now: number) {
      id = requestAnimationFrame(draw);
      if (!el!.clientWidth || now-last < (motion.matches ? 1000 : 32)) return;
      last = now;
      const ratio = Math.min(window.devicePixelRatio || 1,2);
      const w = Math.round(el!.clientWidth*ratio), h = Math.round(el!.clientHeight*ratio);
      if (el!.width !== w || el!.height !== h) { el!.width=w; el!.height=h; }
      left.getFloatTimeDomainData(l);
      right.getFloatTimeDomainData(r);
      ctx!.clearRect(0,0,w,h);
      const scale=h*0.92;
      ctx!.beginPath();
      for (let i=0;i<Math.min(l.length,r.length);i++) {
        const x=w/2+l[i]*scale, y=h/2-r[i]*scale;
        if(i===0) ctx!.moveTo(x,y); else ctx!.lineTo(x,y);
      }
      ctx!.strokeStyle='#e2b872';
      ctx!.lineWidth=ratio;
      ctx!.stroke();
    }
    id=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(id);
  },[channels]);
  return <figure className="trace-display"><canvas ref={canvas} style={{width:'100%',height:'100%'}} aria-label="Stereo audio phase portrait"/>
    <figcaption className="label">Stereo phase · L × R</figcaption>
    {channels.length!==2 && <div className="screen-idle">Awaiting instrument audio</div>}
  </figure>;
}
