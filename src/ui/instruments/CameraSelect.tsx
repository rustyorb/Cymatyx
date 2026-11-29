import { CameraFeed } from './CameraFeed';
import { useEffect, useSyncExternalStore, useState } from 'react';
import { bus } from '../../bus/store';
import { useSignal } from '../../bus/useSignal';
import { listCameras, enablePreview, getPreview, subscribePreview, stopPreview } from '../../sensor/camera';

export function CameraSelect() {
  const device = useSignal('cam_device');
  const state = useSignal('session_state');
  const locked = state !== 'idle' && state !== 'summary';
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [message, setMessage] = useState('');
  const capture = useSyncExternalStore(subscribePreview, getPreview);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => listCameras().then(result => {
      if (active) setCams(result.filter(cam => cam.deviceId));
    }).catch(() => { if (active) setMessage('Enable camera access to list connected devices.'); });
    void refresh();
    navigator.mediaDevices?.addEventListener('devicechange', refresh);
    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener('devicechange', refresh);
    };
  }, [capture]);

  async function showPreview(selected: string | null) {
    setBusy(true);
    setMessage('Opening camera. Allow access if your browser asks.');
    try {
      await enablePreview(selected);
      setMessage('');
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      setMessage(name === 'NotAllowedError' ? 'Camera access was denied. Allow Camera in the browser’s site permissions, then retry.'
        : name === 'NotReadableError' ? 'The camera is busy. Close Windows Camera and other apps using it, then retry.'
        : name === 'OverconstrainedError' || name === 'NotFoundError' ? 'Camera unavailable. Select Browser default, reconnect the webcam, and retry.'
        : e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  return <div className="camera-picker">
    <button type="button" className="btn-round" onClick={() => {
      if (capture) { stopPreview(); setMessage('Camera stopped.'); }
      else void showPreview(device);
    }} disabled={locked || busy}>
      {capture ? 'Turn camera off' : 'Enable camera & show preview'}
    </button>
    <label><span className="label">Camera input</span>
      <select className="jack-select" value={device ?? ''} disabled={locked || busy} onChange={event => {
        const selected = event.target.value || null;
        bus.getState().set('cam_device', selected);
        if (capture) void showPreview(selected);
        else setMessage('');
      }}>
        <option value="">Browser default</option>
        {device && !cams.some(c => c.deviceId === device) && <option value={device}>Saved camera</option>}
        {cams.map((c, i) => <option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>)}
      </select>
    </label>
    <div className="camera-test-feed">{capture && <CameraFeed source={capture.video} />}</div>
    <p role="status">{message || (capture ? capture.label : locked ? 'End the session to change cameras.' : 'Preview once to reveal the camera names available to this browser.')}</p>
  </div>;
}
