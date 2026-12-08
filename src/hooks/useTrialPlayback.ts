import { useEffect, useState } from 'react';

export function useTrialPlayback(last: number, rate: number) {
  const [position, setPosition] = useState(0);
  const [playFrom, setPlayFrom] = useState<{ at: number; sample: number } | null>(null);
  const sample = Math.min(position, last);

  useEffect(() => {
    if (!playFrom) return;
    const timer = window.setInterval(() => {
      if (document.hidden) {
        setPlayFrom(null);
        return;
      }
      const elapsed = (performance.now() - playFrom.at) / 1000;
      const next = Math.round(playFrom.sample + elapsed * rate);
      setPosition(Math.min(last, next));
      if (next >= last) setPlayFrom(null);
    }, 40);
    return () => window.clearInterval(timer);
  }, [last, rate, playFrom]);

  function seek(next: number) {
    setPlayFrom(null);
    setPosition(Math.min(last, Math.max(0, next)));
  }

  function togglePlay() {
    if (playFrom) {
      setPlayFrom(null);
      return;
    }
    const from = sample >= last ? 0 : sample;
    setPosition(from);
    setPlayFrom({ at: performance.now(), sample: from });
  }

  return { sample, playing: playFrom !== null, seek, togglePlay };
}
