// MindPlace RGB carriers, with a quarter-level reference alternating between ears.
export const spectraHz=[18200,18700,19200,19700];
const fullScale=10**(-24/20);
const tau=2*Math.PI;
export class SpectraEncoder {
  private phases=[0,0,0,0];
  private clock=0;
  constructor(private rate:number) {}
  write(left:Float32Array,right:Float32Array,i:number,rgb:ArrayLike<number>) {
    if(this.rate<=39400) return;
    const ref=Math.sin(this.phases[0])*fullScale*.25;
    let a=this.clock<.125?ref:0;
    let b=this.clock>=.5 && this.clock<.625?ref:0;
    for(let c=0;c<3;c++) {
      const tone=Math.sin(this.phases[c+1])*fullScale;
      a+=tone*rgb[c]; b+=tone*rgb[c+3];
    }
    for(let k=0;k<4;k++) this.phases[k]=(this.phases[k]+tau*spectraHz[k]/this.rate)%tau;
    this.clock=(this.clock+10/this.rate)%1;
    left[i]+=a; right[i]+=b;
  }
}

/** Ten-millisecond coherent windows separate adjacent carriers by five bins. */
export class SpectraDecoder {
  private sumI=new Float64Array(8);
  private sumQ=new Float64Array(8);
  private phase=new Float64Array(4);
  private count=0;
  levels=new Float64Array(6);
  reference=[0,0];
  locked=false;
  private samples=0;
  private previousEar=-1;
  private lastEdge=-Infinity;
  private validEdges=0;
  private referencePeak=0;
  constructor(private rate:number) {}
  push(left:number,right:number) {
    for(let k=0;k<4;k++) {
      const cos=Math.cos(this.phase[k]),sin=Math.sin(this.phase[k]);
      this.sumI[k]+=left*cos;this.sumQ[k]+=left*sin;
      this.sumI[k+4]+=right*cos;this.sumQ[k+4]+=right*sin;
      this.phase[k]=(this.phase[k]+tau*spectraHz[k]/this.rate)%tau;
    }
    this.samples++;
    if(++this.count<Math.round(this.rate*.01)) return false;
    for(let k=0;k<8;k++) {
      const level=2*Math.hypot(this.sumI[k],this.sumQ[k])/(this.count*fullScale);
      if(k%4===0) this.reference[k/4]=level;
      else this.levels[k-(k<4?1:2)]=level;
    }
    const peak=Math.max(...this.reference);
    const ear=this.reference[0]>this.reference[1]?0:1;
    const elapsed=(this.samples-this.lastEdge)/this.rate;
    if(peak>.008 && this.reference[1-ear]<peak*.4 && ear!==this.previousEar) {
      this.validEdges=elapsed>=.029 && elapsed<=.071?this.validEdges+1:1;
      this.lastEdge=this.samples;this.previousEar=ear;
    }
    if((this.samples-this.lastEdge)/this.rate>.15){this.validEdges=0;this.previousEar=-1;}
    this.locked=this.validEdges>=4;
    this.referencePeak=Math.max(this.referencePeak*.9999,peak);
    const scale=this.locked ? .25/this.referencePeak : 1;
    for(let k=0;k<6;k++) this.levels[k]=Math.min(1,this.levels[k]*scale);
    this.count=0;this.sumI.fill(0);this.sumQ.fill(0);
    return true;
  }
}
