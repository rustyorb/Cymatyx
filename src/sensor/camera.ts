import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { roiRects, meanRgb, type Rect } from './roi';
import type { RoiName, RoiSample } from '../engine/types';

export const SAMPLE_WIDTH = 160;
export const SAMPLE_HEIGHT = 120;
const W = SAMPLE_WIDTH, H = SAMPLE_HEIGHT;
// Pinned to the installed @mediapipe/tasks-vision version (JS and WASM must match).
export const TASKS_VISION_VERSION = '0.10.35';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export type CamStatus = 'loading' | 'ready' | 'tracking' | 'lost';

export interface CameraHandle {
  stop(): void;
  readonly video: HTMLVideoElement;
  readonly rects: Record<RoiName, Rect> | null;
  readonly label: string;
}

export async function listCameras(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
}

/** Capture is shared by Settings preview and the measurement engine. */
export async function openCamera(deviceId: string | null) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable here. Open Cymatyx on localhost or HTTPS.');
  const video: MediaTrackConstraints = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
  if (deviceId) video.deviceId = { exact: deviceId };
  else video.facingMode = 'user';
  const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
  const release = () => {
    stream.getTracks().forEach((t) => t.stop());
  };
  const el = document.createElement('video');
  el.srcObject = stream;
  el.muted = true;
  el.playsInline = true;
  try {
    await el.play();
  } catch (error) {
    release();
    throw error;
  }
  return { video: el, label: stream.getVideoTracks()[0]?.label || 'camera', stop() { release(); el.srcObject = null; } };
}

type Capture = Awaited<ReturnType<typeof openCamera>>;
let preview: Capture | null = null;
let opening: Promise<Capture> | null = null;
let previewDevice: string | null = null;
const listeners = new Set<() => void>();
export const getPreview = () => preview;
export function subscribePreview(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publishPreview(value: Capture | null) {
  preview = value;
  listeners.forEach(listener => listener());
}
export function stopPreview() {
  opening = null;
  preview?.stop();
  publishPreview(null);
}
export async function enablePreview(device: string | null) {
  if (previewDevice === device && (preview || opening)) return (preview || opening)!;
  stopPreview();
  previewDevice = device;
  const request = openCamera(device);
  opening = request;
  try {
    const handle = await request;
    if (opening !== request) {
      handle.stop();
      throw new Error('Camera selection changed.');
    }
    const stream = handle.video.srcObject as MediaStream;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (preview === handle) stopPreview();
    }, { once: true });
    publishPreview(handle);
    return handle;
  } finally {
    if (opening === request) opening = null;
  }
}

let landmarkerPromise: Promise<FaceLandmarker> | null = null;
function loadLandmarker() {
  landmarkerPromise ??= FilesetResolver.forVisionTasks(WASM)
    .then((fileset) =>
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
      }),
    )
    .catch((e: unknown) => {
      landmarkerPromise = null; // one offline START must not poison every later START
      throw e;
    });
  return landmarkerPromise;
}

/**
 * Owns getUserMedia + the frame loop. Emits one RoiSample per video frame — but ONLY while a face is
 * tracked. No face → status 'lost' and no samples: a reading the tracker cannot vouch for is not taken.
 */
export async function startCamera(
  deviceId: string | null,
  onSample: (s: RoiSample) => void,
  onStatus: (s: CamStatus) => void,
  onError?: (e: Error) => void,
): Promise<CameraHandle> {
  onStatus('loading');
  const landmarker = await loadLandmarker();
  const shared = previewDevice === deviceId ? preview ?? (opening && await opening) : null;
  const capture = shared ?? await openCamera(deviceId);
  const el = capture.video;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    if (capture !== preview) capture.stop();
    throw new Error('Camera frame processing is unavailable in this browser.');
  }
  onStatus('ready');

  let rects: Record<RoiName, Rect> | null = null;
  let raf = 0;
  let stopped = false;
  let lastVideoTime = -1;
  const decodedFrames = typeof el.requestVideoFrameCallback === 'function';
  function schedule() {
    raf = decodedFrames
      ? el.requestVideoFrameCallback((_now, frame) => tick(frame.mediaTime, frame.captureTime ?? frame.presentationTime))
      : requestAnimationFrame(now => tick(el.currentTime, now));
  }
  const tick = (mediaTime: number, frameTime: number) => {
    if (stopped) return;
    try {
      if (el.readyState >= 2 && mediaTime !== lastVideoTime) {
        lastVideoTime = mediaTime;
        ctx.drawImage(el, 0, 0, W, H);
        const lm = landmarker.detectForVideo(el, performance.now()).faceLandmarks[0];
        if (lm) {
          const previous = rects;
          rects = roiRects(lm, W, H);
          const r = rects;
          const sample = (name: RoiName) => meanRgb(ctx.getImageData(r[name].x, r[name].y, r[name].w, r[name].h).data);
          onStatus('tracking');
          const move = previous ? Math.hypot(r.forehead.x-previous.forehead.x,r.forehead.y-previous.forehead.y)/Math.max(1,r.forehead.w/.36) : 0;
          onSample({ t: frameTime, motion:move, rois: { forehead: sample('forehead'), cheekL: sample('cheekL'), cheekR: sample('cheekR') } });
        } else {
          rects = null;
          onStatus('lost');
        }
      }
    } catch (e) {
      onError?.(e instanceof Error ? e : new Error(String(e)));
    } finally {
      if (!stopped) schedule();
    }
  };
  schedule();

  return {
    stop() {
      stopped = true;
      if (decodedFrames) el.cancelVideoFrameCallback(raf);
      else cancelAnimationFrame(raf);
      if (capture === preview) stopPreview();
      else capture.stop();
    },
    video: el,
    get rects() {
      return rects;
    },
    label: capture.label,
  };
}
