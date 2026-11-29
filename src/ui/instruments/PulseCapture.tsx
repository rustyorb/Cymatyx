import { finishPulseCapture, pulseCsv, startPulseCapture, usePulseCapture } from '../../sensor/pulseCapture';
import { useSignal } from '../../bus/useSignal';

export function PulseCapture() {
  const state = usePulseCapture(s => s.state);
  const live = useSignal('cam_live');
  function save() {
    const url = URL.createObjectURL(new Blob([pulseCsv()],{type:'text/csv'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cymatyx-camera-colors.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  return <details><summary>Pulse comparison</summary>
    <p>Record up to 60 seconds of tracked forehead and cheek colors. Start your reference pulse recording at the same time.</p>
    {state === 'recording' ? <button className="btn-round" onClick={finishPulseCapture}>Finish capture</button> :
      <button className="btn-round" disabled={!live} onClick={startPulseCapture}>{state === 'ready' ? 'Record again' : 'Record camera samples'}</button>}
    {state === 'ready' && <button className="btn-round" onClick={save}>Save sample CSV</button>}
  </details>;
}
