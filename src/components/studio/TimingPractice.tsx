import { useEffect, useRef, useState } from 'react';

type CueState = 'idle' | 'waiting' | 'respond' | 'finished';

export default function TimingPractice() {
  const [cue, setCue] = useState<CueState>('idle');
  const [notice, setNotice] = useState('');
  const state = useRef<CueState>('idle');
  const onset = useRef(0);
  const timer = useRef(0);
  const frame = useRef(0);
  const target = useRef<HTMLButtonElement>(null);

  function changeCue(next: CueState) {
    state.current = next;
    setCue(next);
  }

  useEffect(() => {
    const cancel = () => {
      if (state.current !== 'waiting' && state.current !== 'respond') return;
      window.clearTimeout(timer.current);
      window.cancelAnimationFrame(frame.current);
      state.current = 'finished';
      setCue('finished');
      setNotice('Practice interrupted. Start again when ready.');
    };
    document.addEventListener('visibilitychange', cancel);
    window.addEventListener('blur', cancel);
    return () => {
      window.clearTimeout(timer.current);
      window.cancelAnimationFrame(frame.current);
      document.removeEventListener('visibilitychange', cancel);
      window.removeEventListener('blur', cancel);
    };
  }, []);

  function start() {
    window.clearTimeout(timer.current);
    window.cancelAnimationFrame(frame.current);
    setNotice('');
    changeCue('waiting');
    target.current?.focus();
    timer.current = window.setTimeout(() => {
      frame.current = window.requestAnimationFrame(() => {
        onset.current = performance.now();
        changeCue('respond');
        timer.current = window.setTimeout(() => {
          changeCue('finished');
          setNotice('No response. Start another round when ready.');
        }, 3000);
      });
    }, 1000 + Math.random() * 1600);
  }

  function respond(input: string) {
    if (state.current !== 'waiting' && state.current !== 'respond') return;
    window.clearTimeout(timer.current);
    window.cancelAnimationFrame(frame.current);
    setNotice(state.current === 'waiting'
      ? 'Too early. Wait for the Respond now cue.'
      : `${Math.round(performance.now() - onset.current)} ms estimated · ${input}`);
    changeCue('finished');
  }

  return (
    <section className="studio-panel lab-stack">
      <h2>Response Timing Practice</h2>
      <p>Start a round and wait for the cue. Press Space or Enter while the response area is focused, click it, or tap it on a phone.</p>
      <div className="lab-actions">
        <button type="button" className="btn-primary" disabled={cue === 'waiting' || cue === 'respond'}
          onClick={start}>Start timing practice</button>
      </div>
      <button type="button" ref={target} className="studio-cue" data-cue={cue}
        onPointerDown={(event) => { if (event.isPrimary && event.button === 0) respond(event.pointerType || 'pointer'); }}
        onKeyDown={(event) => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) respond('keyboard');
          }
        }}
        onClick={(event) => { if (event.detail === 0) respond('button activation'); }}>
        {cue === 'waiting' ? 'Wait for the cue' : cue === 'respond' ? 'Respond now' : 'Response area'}
      </button>
      <p role="status">{notice || 'Your estimate will appear here.'}</p>
      <p>This estimate includes display and input delays. It is for practice and is discarded when you leave this activity.</p>
    </section>
  );
}
