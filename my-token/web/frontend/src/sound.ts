let context: AudioContext | undefined;

export function playSound(kind: 'latch' | 'paper' | 'seal') {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(error => console.warn('Audio could not resume:', error));
    const now = context.currentTime;
    const gain = context.createGain();
    gain.connect(context.destination);
    if (kind === 'paper') {
      const length = Math.floor(context.sampleRate * 0.12);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * Math.sin(i / length * Math.PI);
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      source.connect(filter).connect(gain);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      source.start(now);
    } else {
      const oscillator = context.createOscillator();
      oscillator.type = kind === 'seal' ? 'sine' : 'triangle';
      oscillator.frequency.setValueAtTime(kind === 'seal' ? 135 : 190, now);
      oscillator.frequency.exponentialRampToValueAtTime(kind === 'seal' ? 42 : 75, now + 0.1);
      gain.gain.setValueAtTime(kind === 'seal' ? 0.16 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      oscillator.connect(gain);
      oscillator.start(now);
      oscillator.stop(now + 0.16);
    }
  } catch (error) {
    console.warn('Sound effect unavailable:', error);
  }
}
