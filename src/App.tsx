import type { BioFrame } from './engine/types';
import { useEffect, useState } from 'react';
import { Rack } from './ui/rack/Rack';
import { RackBack, SettingsPage } from './ui/rack/RackBack';
import { createOrchestrator } from './session/orchestrate';
import { useSignal } from './bus/useSignal';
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
    __cymatyx?: { audioLevel: () => number };
  }
}
if (import.meta.env.DEV) window.__cymatyx = { audioLevel }; // dev/e2e only, never in the production bundle

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(location.hash === '#settings');
  useEffect(() => {
    const navigate = () => {
      setSettingsOpen(location.hash === '#settings');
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
    <>
      <header className="masthead">
        <div className="nameplate"><h1>Cymatyx</h1>
          <p>Closed-loop biofeedback instrument</p>
        </div>
      <nav className="page-tabs" aria-label="Main navigation">
        <a href="#instrument" aria-current={!settingsOpen ? 'page' : undefined}>Instrument</a>
        <a href="#settings" aria-current={settingsOpen ? 'page' : undefined}>Settings</a>
      </nav>
      </header>
      {window.isSecureContext === false && <aside className="connection-note">
        This address blocks camera, microphone, and session audio. On the computer running Cymatyx, <a href={local.href}>open the local instrument</a>. For a different device, use HTTPS.
      </aside>}
      <div hidden={settingsOpen}>
      <Rack visible={!settingsOpen} stereo={orch.stereo} changeFrequency={orch.changeFrequency} onAsk={orch.ask} frame={tracking ? frame : null} video={video} regions={tracking ? orch.regions : null} onStart={() => void orch.start()} onEnd={() => void orch.end()} />
      <RackBack />
      </div>
      {settingsOpen && <SettingsPage />}
    </>
  );
}
