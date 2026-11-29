import { useEffect, useRef } from 'react';

export function CameraFeed({ source }: { source: HTMLVideoElement }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    video.srcObject = source.srcObject;
    return () => { video.srcObject = null; };
  }, [source]);
  return <video ref={ref} autoPlay muted playsInline className="w-full h-full object-contain" />;
}
