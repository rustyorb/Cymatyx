import {geometries,type Track} from './protocol';
import {waveform,type VisualFrame} from './synthesis';

const vertex='attribute vec2 pos; varying vec2 uv; void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}';
const fragment=`
precision highp float;
varying vec2 uv;
uniform vec3 pigment;
uniform float aspect, phase, travel, scale, rotation, intensity, geometry, eye;
void main(){
  if((eye<-.5 && uv.x>0.) || (eye>.5 && uv.x<0.)) discard;
  vec2 p=uv*vec2(aspect,1.);
  p=mat2(cos(rotation),-sin(rotation),sin(rotation),cos(rotation))*p;
  float r=max(.002,length(p)), a=atan(p.y,p.x), f=0.;
  if(geometry<.5){
    f=.5+.5*cos(a*5.+log(r)*scale+travel);
  }else if(geometry<1.5){
    vec2 z=p*1.4;
    vec2 c=vec2(-.72+.09*cos(travel),.18+.12*sin(travel));
    float n=0.;
    for(int i=0;i<28;i++){
      if(dot(z,z)>4.)break;
      z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
      n+=1.;
    }
    f=.5+.5*cos(n*scale*.13+phase);
  }else if(geometry<2.5){
    float u=length(p-vec2(.45,.1))*scale*3.-travel;
    float v=length(p+vec2(.45,.1))*scale*3.-travel;
    f=pow((sin(u)+sin(v))*.25+.5,2.);
  }else{
    float ring=.48+.17*cos(5.*a+travel)+.1*cos(3.*a-travel);
    f=exp(-abs(r-ring)*max(1.,scale)*6.);
  }
  gl_FragColor=vec4(pigment,f*intensity);
}`;

export function createField(canvas:HTMLCanvasElement) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!gl) throw new Error('WebGL is unavailable on this display.');
  const program=gl.createProgram()!;
  function compile(type:number,code:string) {
    const s=gl!.createShader(type)!;
    gl!.shaderSource(s,code);gl!.compileShader(s);
    if(!gl!.getShaderParameter(s,gl!.COMPILE_STATUS)) {
      const message=gl!.getShaderInfoLog(s);
      gl!.deleteShader(s);gl!.deleteProgram(program);
      throw new Error(message??'Shader compilation failed.');
    }
    gl!.attachShader(program,s);gl!.deleteShader(s);
  }
  compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Visual layer shader could not link.');
  gl.useProgram(program);
  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const location=gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
  const uniforms=Object.fromEntries(['pigment','aspect','phase','travel','scale','rotation','intensity','geometry','eye'].map(k=>[k,gl.getUniformLocation(program,k)]));
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return {
    begin() {
      const width=Math.max(1,Math.round(canvas.clientWidth)),height=Math.max(1,Math.round(canvas.clientHeight));
      if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
      gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.aspect,width/height);
    },
    draw(t:Track,v:VisualFrame,seconds:number,age:number) {
      const phase=v.phase+age*v.speed, depth=Math.min(1,Math.max(0,v.depth));
      const env=1-depth+depth*(1+waveform(t.shape,phase))*.5;
      const color=parseInt(t.color.slice(1),16);
      gl.uniform3f(uniforms.pigment,(color>>16)/255,((color>>8)&255)/255,(color&255)/255);
      gl.uniform1f(uniforms.intensity,Math.max(0,Math.min(1,v.gain*env)));
      gl.uniform1f(uniforms.phase,phase*2*Math.PI);
      gl.uniform1f(uniforms.travel,seconds*v.movement*2*Math.PI);
      gl.uniform1f(uniforms.rotation,seconds*v.rotation*Math.PI/180);
      gl.uniform1f(uniforms.geometry,geometries.indexOf(t.geometry));
      gl.uniform1f(uniforms.scale,v.scale);gl.uniform1f(uniforms.eye,t.eye==='both'?0:t.eye==='left'?-1:1);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    close(){gl.deleteBuffer(buf);gl.deleteProgram(program);}
  };
}
