export interface Player {
  play(blob: Blob): Promise<void>;
  stop(): void;
  readonly playing: boolean;
}

/** One <audio> at a time. play() resolves when playback ends or is stopped; rejects if the element errors. */
export function createPlayer(): Player {
  let el: HTMLAudioElement | null = null;
  let url: string | null = null;
  let finish: ((error?: Error) => void) | null = null;
  const cleanup = (error?: Error) => {
    if (el) {
      el.onended = el.onerror = null;
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    if (url) URL.revokeObjectURL(url);
    el = null;
    url = null;
    const f = finish;
    finish = null;
    f?.(error);
  };
  return {
    get playing() {
      return el !== null;
    },
    async play(blob) {
      cleanup();
      const a = new Audio();
      url = URL.createObjectURL(blob);
      a.src = url;
      el = a;
      await new Promise<void>((resolve, reject) => {
        finish = (error) => error ? reject(error) : resolve();
        a.onended = () => cleanup();
        a.onerror = () => cleanup(new Error('Audio playback failed'));
        a.play().catch((error) => {
          if (el === a) cleanup(error instanceof Error ? error : new Error(String(error)));
        });
      });
    },
    stop: cleanup,
  };
}
