/** Contours of two interfering standing waves, sampled at the current audio phase. */
export function drawWaveField(canvas: HTMLCanvasElement, phase: number, carrier: number, precision = false) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) {
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  const angle = phase*2*Math.PI, tuning = Math.log2(1+carrier/100);
  const light = ctx.createRadialGradient(w*.5,h*.5,2,w*.5,h*.5,w*.52);
  light.addColorStop(0,'#ffe3a4'); light.addColorStop(.12,'#f6ab75');
  light.addColorStop(.28,'#d6a6ff'); light.addColorStop(.62,'#ab7df1'); light.addColorStop(1,'#81549e');
  ctx.strokeStyle = light;
  ctx.lineCap='round';
  if (precision) {
    // Project closed sections of an oscillator surface onto the graticule.
    for(let ring=0;ring<48;ring++){
      const lat=ring/47*Math.PI, radius=Math.sin(lat);
      ctx.beginPath();
      for(let i=0;i<=160;i++){
        const lon=i*Math.PI/80, r=radius*(1+.14*Math.cos(4*lon+angle)*radius);
        const x=w*(.5+.38*r*Math.cos(lon));
        const y=h*(.51+.19*r*Math.sin(lon)-.26*Math.cos(lat)-.13*radius*Math.cos(lon*(2+Math.round(tuning))+angle));
        if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.globalAlpha=.32+.52*radius;ctx.stroke();
    }
    ctx.globalAlpha=1; return;
  }
  const nx=Math.max(40,Math.min(150,Math.ceil(w/7))), ny=Math.max(28,Math.min(86,Math.ceil(h/6)));
  const values=new Float32Array((nx+1)*(ny+1)), spacing=.092, paths:Path2D[]=[];
  const stride=nx+1, dx=w/nx, dy=h/ny;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const x=(i/nx-.5)*Math.min(3.9,w/h)*2.65, y=(j/ny-.5)*3.7;
    values[j*stride+i]=Math.cos(x*(1.9+.12*tuning)+.35*(Math.cos(y*1.9)-1)+angle)
      -Math.cos(y*2.55-.26*Math.sin(x*1.8)-angle)+.12*Math.sin(x*1.7)*Math.sin(y*1.5);
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const n=j*stride+i, a=values[n],b=values[n+1],c=values[n+stride+1],d=values[n+stride];
    const first=Math.ceil(Math.min(a,b,c,d)/spacing),last=Math.floor(Math.max(a,b,c,d)/spacing);
    for(let k=first;k<=last;k++){
      const z=k*spacing,p=paths[k+32]??(paths[k+32]=new Path2D());
      const hits:number[]=[];
      if((a<z)!==(b<z))hits.push(i+(z-a)/(b-a),j);
      if((b<z)!==(c<z))hits.push(i+1,j+(z-b)/(c-b));
      if((c<z)!==(d<z))hits.push(i+(z-d)/(c-d),j+1);
      if((d<z)!==(a<z))hits.push(i,j+(z-a)/(d-a));
      for(let q=0;q+3<hits.length;q+=4){p.moveTo(hits[q]*dx,hits[q+1]*dy);p.lineTo(hits[q+2]*dx,hits[q+3]*dy);}
    }
  }
  paths.forEach((p,i)=>{
    const intensity=Math.exp(-Math.abs(i-32)*.18);
    if(intensity>.36){ctx.lineWidth=3+intensity*8;ctx.globalAlpha=.03+.075*intensity;ctx.stroke(p);}
    ctx.lineWidth=1+intensity*3;ctx.globalAlpha=.07+.13*intensity;ctx.stroke(p);
    ctx.lineWidth=.68+intensity*.65;ctx.globalAlpha=.40+.57*intensity;ctx.stroke(p);
  });
  ctx.globalAlpha=1;
}
