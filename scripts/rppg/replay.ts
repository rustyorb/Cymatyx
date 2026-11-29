// Run with npx vite-node --config vitest.config.ts scripts/rppg/replay.ts CAMERA.csv ECG.csv
// Input format: github.com/PrinceSamuel408/rppg-project, results/dataset/
// subject1_tiles.csv and subject1_ecg_bpm.csv at commit 96728c7c.
import { readFileSync } from 'node:fs';
import { HeartbeatEngine as July } from './july-engine';
import { HeartbeatEngine } from '../../src/engine/engine';
import { modulate, type ParamPatch } from '../../src/rules/modulate';

function rows(path: string, header: string) {
  const [first,...data] = readFileSync(path,'utf8').trim().split(/\r?\n/);
  if (first !== header) throw new Error('Unexpected CSV columns in ' + path);
  let previous = -Infinity;
  return data.map(line => {
    const row = line.split(',').map(Number);
    if (row.length !== header.split(',').length || !row.every(Number.isFinite) || row[0] <= previous)
      throw new Error('Invalid or unsorted row: ' + line);
    previous = row[0];
    return row;
  });
}
const [cameraFile,ecgFile] = process.argv.slice(2);
if (!cameraFile || !ecgFile) throw new Error('Provide the camera RGB CSV and reference CSV (one timestamp per ECG beat).');
const camera = rows(cameraFile,'t_seconds,forehead_r,forehead_g,forehead_b,cheek1_r,cheek1_g,cheek1_b,cheek2_r,cheek2_g,cheek2_b');
const ecg = rows(ecgFile,'t_seconds,bpm');
if (camera.length < 2 || ecg.length < 3) throw new Error('Recording is too short to compare.');
const fps = (camera.length-1)/(camera.at(-1)![0]-camera[0][0]);
const july = new July(), current = new HeartbeatEngine();
const stats = () => ({eligible:0, errors:[] as number[], first:null as number|null, dropouts:0, longestGap:0, gap:0, returning:false});
const before = stats(), after = stats();
function score(s:ReturnType<typeof stats>,t:number,bpm:number|null,reference:number|null) {
  if (bpm && s.first === null) s.first=t;
  if (reference === null) return;
  s.eligible++;
  if (bpm) {
    s.errors.push(Math.abs(bpm-reference));
    s.gap=0; s.returning=true;
  } else {
    if (s.returning) s.dropouts++;
    s.returning=false;
    s.longestGap=Math.max(s.longestGap,++s.gap);
  }
}
let firstBeat=0,lastBeat=0;
let patch:ParamPatch|null=null, nextTick=0, adaptiveTicks=0, totalTicks=0;
let firstAdaptive:object|null=null;
const actualNow=Date.now;
let replayTime=0;
// The archived engine reads Date.now internally. Give it the recording clock.
Date.now=()=>replayTime;
try {
  for (const row of camera) {
    const t=row[0]; replayTime=t*1000;
    const rgb=(n:number)=>({r:row[n],g:row[n+1],b:row[n+2]});
    const old=july.process(row[2],fps);
    const f=current.process({t:replayTime,rois:{forehead:rgb(1),cheekL:rgb(4),cheekR:rgb(7)}},'auto');
    while(lastBeat<ecg.length && ecg[lastBeat][0]<=t) lastBeat++;
    while(firstBeat<lastBeat && ecg[firstBeat][0]<t-8) firstBeat++;
    // Common trailing window; count complete ECG beat intervals inside it.
    const n=lastBeat-firstBeat;
    const ref=t>=8 && t<=ecg.at(-1)![0] && n>=3 ? 60*(n-1)/(ecg[lastBeat-1][0]-ecg[firstBeat][0]) : null;
    score(before,t,old.bpm,ref); score(after,t,f.bpm,ref);
    if (t>=nextTick) {
      nextTick+=0.5; totalTicks++;
      patch=modulate({goal:'ENERGY',bpm:f.bpm,coherence:f.coherence},patch);
      if (patch.beat_hz>18) { adaptiveTicks++; firstAdaptive ??= {t,bpm:f.bpm,beatHz:patch.beat_hz}; }
    }
  }
} finally { Date.now=actualNow; }
function result(s:ReturnType<typeof stats>) {
  const v=s.errors.sort((a,b)=>a-b);
  return {eligible:s.eligible, available:v.length,firstSec:s.first, coveragePct:100*v.length/s.eligible,
    mae:v.reduce((a,b)=>a+b,0)/v.length, p95:v[Math.ceil(v.length*.95)-1],
    within5PctAll:100*v.filter(e=>e<=5).length/s.eligible,dropouts:s.dropouts,longestGapSec:s.longestGap/fps};
}
console.log(JSON.stringify({frames:camera.length,fps,ecgBeats:ecg.length,july:result(before),current:result(after),
  energyAudio:{totalTicks,adaptiveTicks,firstAdaptive}},null,2));
