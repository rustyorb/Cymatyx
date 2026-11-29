import type { BioFrame } from './engine/types';
import { useEffect, useState } from 'react';
import { Rack } from './ui/rack/Rack';
import { SettingsPage } from './ui/rack/RackBack';
import { createOrchestrator } from './session/orchestrate';
import { useSignal } from './bus/useSignal';
import { GoalSelector } from './ui/instruments/GoalSelector';
import { SessionClock } from './ui/instruments/SessionTimeline';
import { PowerSwitch } from './ui/instruments/PowerSwitch';
import { displayClock,useComposition,useScores } from './composer/state';
import workletUrl from './synth/worklet.ts?worker&url';

// One orchestrator per page. Module scope keeps StrictMode's double-render from spawning two loops.
const orch = createOrchestrator(workletUrl);

/** Peak absolute sample on the synth analyser right now (0 when silent). Exposed for the e2e smoke. */
function audioLevel(): number {
  const a = orch.analyser;
  if (!a) return 0;
  const buf = new Float32Array(a.fftSize);
  a.getFloatTimeDomainData(buf);
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  return peak;
}
declare global {
  interface Window {
    __cymatyx?: { audioLevel: () => number; scoreLight: () => number };
  }
}
if (import.meta.env.DEV) window.__cymatyx = { audioLevel, scoreLight:()=>displayClock.light }; // dev/e2e only, never in the production bundle

const pages = ['Experience','Instrument','Composer','Experiments','Research','Settings'] as const;
export type Workspace = typeof pages[number];
const route = () => pages.find(p => '#'+p.toLowerCase() === location.hash.toLowerCase()) ?? 'Experience';

export default function App() {
  const [page, setPage] = useState(route);
  const [immersive, setImmersive] = useState(false);
  const [visuals,setVisuals] = useState(false);
  const [player,setPlayer] = useState<HTMLAudioElement|null>(null);
  const [visitedSettings,setVisitedSettings] = useState(page==='Settings');
  const session = useSignal('session_state');
  const error = useSignal('last_error');
  const {armed,run} = useComposition();
  const slot = useScores(s=>s.slot);
  const randomize = useScores(s=>s.randomize);
  useEffect(()=>{
    if(!immersive)return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setImmersive(false);document.getElementById('immersive-switch')?.focus();}};
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[immersive]);
  useEffect(() => {
    const navigate = () => {
      const next=route();
      setPage(next); setImmersive(false);
      if(next==='Settings')setVisitedSettings(true);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const local = new URL(location.href);
  local.hostname = 'localhost';
  const [frame, setFrame] = useState<BioFrame | null>(null);
  const tracking = useSignal('cam_status') === 'tracking';
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const live = useSignal('cam_live');
  useEffect(() => {
    orch.onFrame(setFrame);
    return () => orch.onFrame(() => {});
  }, []);
  useEffect(() => {
    setVideo(orch.video);
    if (!live) setFrame(null); // the scope shows a trace only while the camera is sampling
  }, [live]);
  return (
    <div className={'instrument-shell'+(immersive?' immersive':'')} data-page={page}>
      <header className="bridge"><a className="brand" href="#experience" aria-label="Cymatyx Experience"><i aria-hidden="true">∿</i>Cymatyx</a>
        <nav aria-label="Main navigation">{pages.map(p=><a key={p} href={'#'+p.toLowerCase()} aria-current={p===page?'page':undefined}>{p}</a>)}</nav></header>
      {window.isSecureContext === false && <aside className="connection-note">Camera and microphone require a secure connection. <a href={local.href}>Open the local instrument</a> or use HTTPS.</aside>}
      {error && <div role="alert" className="fault">{error}</div>}
      <div className="workspace-body">
        <Rack page={page} visuals={visuals} setVisuals={setVisuals} onPlayer={setPlayer} immersive={immersive} toggleImmersive={()=>setImmersive(!immersive)}
          stereo={orch.stereo} changeFrequency={orch.changeFrequency} onAsk={orch.ask} frame={tracking ? frame : null} video={video} regions={tracking ? orch.regions : null}/>
        {visitedSettings && <div hidden={page!=='Settings'}><SettingsPage/></div>}
      </div>
      <footer className="transport" aria-label="Session controller">
        <div className="transport-mode"><span className="legend">Session mode</span><GoalSelector/></div>
        <div className="transport-routing"><strong>{run?'Running '+run.arm+' · '+run.protocol.name:session==='idle'||session==='summary'?'Session ready':'Instrument session'}</strong>
          <small>{armed?'Next score · '+(randomize?'random A/B':slot):'Next · instrument only'} · {visuals?(page==='Experience'||page==='Instrument'?'Visuals enabled':'Field hidden'):'Visuals off'}{live?' · Camera live':''}</small></div>
        {player && <button type="button" onClick={()=>player.pause()}>Pause recording</button>}
        <div className="transport-start"><SessionClock/><span className="state" data-testid="session-state">{session}</span><PowerSwitch onStart={()=>void orch.start()} onEnd={()=>void orch.end()}/></div>
      </footer>
    </div>
  );
}
