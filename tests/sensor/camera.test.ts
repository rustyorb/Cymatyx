import { expect, it, vi } from 'vitest';
import { enablePreview, getPreview, startCamera, stopPreview } from '../../src/sensor/camera';

vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  FaceLandmarker: { createFromOptions: async () => ({}) },
}));

it('measures from the selected preview track and releases it when the session ends', async () => {
  const track = Object.assign(new EventTarget(), { label: 'Webcam', stop: vi.fn() });
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  try {
    const preview = await enablePreview('webcam');
    const camera = await startCamera('webcam', vi.fn(), vi.fn());
    expect(camera.video).toBe(preview.video);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    camera.stop();
    expect(getPreview()).toBeNull();
    expect(track.stop).toHaveBeenCalledTimes(1);
  } finally {
    stopPreview();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
