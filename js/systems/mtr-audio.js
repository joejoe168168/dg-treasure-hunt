// Original, quiet game cues. No recording, samples, voices or outside requests.
export class MtrAudio {
  constructor({ volume, muted = false, AudioContext }) {
    this.AudioContext = AudioContext;
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0));
    this.muted = muted;
    this.ctx = null;
    this.out = null;
    this.disposed = false;
  }

  unlock() {
    if (this.disposed || !this.AudioContext || this.volume === 0 || this.muted) return;
    try {
      if (!this.ctx) {
        this.ctx = new this.AudioContext();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.volume;
        this.out.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch { this.dispose(); }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!muted) this.unlock();
    if (this.out && this.ctx?.state !== 'closed') {
      this.out.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  note(freq, tail, level, offset = 0, endFreq = freq, type = 'sine') {
    const a = this.ctx;
    const at = a.currentTime + offset;
    const oscillator = a.createOscillator();
    const envelope = a.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    oscillator.frequency.exponentialRampToValueAtTime(endFreq, at + tail);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + 0.028);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + tail);
    oscillator.connect(envelope).connect(this.out);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(at);
    oscillator.stop(at + tail + 0.02);
  }

  tunnel(seconds) {
    const a = this.ctx;
    const now = a.currentTime;
    const length = Math.max(0.18, seconds - 0.04);
    const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
    const wave = buffer.getChannelData(0);
    // Create the felt low rail sound with a deterministic filtered noise texture.
    let seed = 1979, smoothed = 0;
    for (let i = 0; i < wave.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      smoothed += 0.1 * (seed / 0x80000000 - smoothed);
      const t = i / a.sampleRate;
      wave[i] = smoothed * (0.64 + 0.36 * Math.sin(t * 33));
    }
    const noise = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const gain = a.createGain();
    noise.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(165, now);
    filter.frequency.exponentialRampToValueAtTime(265, now + length * 0.48);
    filter.frequency.exponentialRampToValueAtTime(115, now + length);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.19, now + length * 0.22);
    gain.gain.linearRampToValueAtTime(0, now + length);
    noise.connect(filter).connect(gain).connect(this.out);
    noise.onended = () => { noise.disconnect(); filter.disconnect(); gain.disconnect(); };
    noise.start(now);
    noise.stop(now + length);
    this.note(82, length, 0.044, 0, 113, 'triangle');
  }

  cue(phase, duration) {
    if (this.muted || this.disposed || this.ctx?.state !== 'running' || !this.out) return;
    try {
      if (phase === 'closing') {
        // Uneven original two-note door call, not the real MTR door melody.
        this.note(456, 0.18, 0.095, 0, 456, 'triangle');
        this.note(731, 0.29, 0.09, 0.101, 700, 'sine');
        this.note(112, 0.1, 0.05, 0.28, 79, 'triangle');
      } else if (phase === 'travelling') {
        this.tunnel(duration / 1000);
      } else if (phase === 'arrived') {
        this.note(643, 0.26, 0.09, 0, 645, 'sine');
        this.note(485, 0.34, 0.065, 0.125, 483, 'triangle');
      }
    } catch { this.dispose(); }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try { this.out?.disconnect(); } catch { /* already disconnected */ }
    if (this.ctx?.state !== 'closed') this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.out = null;
  }
}
