import { useEffect, useState } from 'react';

/** True while the stream carries a voice. Stays on briefly after each word, so it does not flicker. */
export function useSpeaking(stream: MediaStream | null, enabled: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    setSpeaking(false);
    if (!stream || !enabled || !stream.getAudioTracks().length || typeof AudioContext === 'undefined') return;
    const context = new AudioContext(), analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    const source = context.createMediaStreamSource(stream); source.connect(analyser);
    void context.resume().catch(() => undefined);
    const samples = new Float32Array(analyser.fftSize); let until = 0;
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0; for (const value of samples) sum += value * value;
      const now = performance.now();
      if (Math.sqrt(sum / samples.length) > 0.015) until = now + 450;
      setSpeaking(now < until);
    }, 100);
    return () => { window.clearInterval(timer); source.disconnect(); void context.close().catch(() => undefined); };
  }, [stream, enabled]);
  return speaking;
}
