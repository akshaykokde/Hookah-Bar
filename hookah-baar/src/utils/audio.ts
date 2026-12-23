// Procedural sound synthesis using Web Audio API (zero external assets)

interface ActiveBubbleNodes {
  noise: AudioBufferSourceNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

class HookahAudioEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private bubbleNodes: ActiveBubbleNodes | null = null;
  private isBubbling: boolean = false;
  private stopTimer: number | null = null;

  private initCtx() {
    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore autoplay restrictions until user gesture
      });
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted && this.isBubbling) {
      this.stopBubbling();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  // Start continuous water bubbling sound during draw
  public startBubbling() {
    if (this.isMuted) return;
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.isBubbling && this.bubbleNodes && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.bubbleNodes.gain.gain.cancelScheduledValues(now);
        this.bubbleNodes.gain.gain.setTargetAtTime(0.18, now, 0.08);
      } catch {
        // ignore
      }
      return;
    }

    this.initCtx();
    if (!this.ctx) return;

    try {
      this.isBubbling = true;

      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(210, this.ctx.currentTime);
      filter.Q.setValueAtTime(4.8, this.ctx.currentTime);

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(13, this.ctx.currentTime);

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(125, this.ctx.currentTime);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, this.ctx.currentTime + 0.14);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start();
      lfo.start();

      this.bubbleNodes = { noise, lfo, lfoGain, filter, gain };
    } catch {
      this.isBubbling = false;
      this.bubbleNodes = null;
    }
  }

  public setBubbleIntensity(charge: number) {
    if (!this.isBubbling || !this.bubbleNodes || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const targetFreq = 180 + charge * 130;
      const targetRate = 11 + charge * 9;
      this.bubbleNodes.filter.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.bubbleNodes.lfo.frequency.setTargetAtTime(targetRate, now, 0.08);
    } catch {
      // ignore
    }
  }

  // Stop bubbling smoothly and cleanly dispose audio nodes
  public stopBubbling() {
    if (!this.bubbleNodes || !this.ctx) {
      this.isBubbling = false;
      this.bubbleNodes = null;
      return;
    }

    const nodes = this.bubbleNodes;
    try {
      const now = this.ctx.currentTime;
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setValueAtTime(Math.max(0.0001, nodes.gain.gain.value), now);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    } catch {
      // ignore
    }

    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
    }

    this.isBubbling = false;
    this.bubbleNodes = null;

    this.stopTimer = window.setTimeout(() => {
      try {
        nodes.noise.stop();
        nodes.lfo.stop();
        nodes.noise.disconnect();
        nodes.lfo.disconnect();
        nodes.lfoGain.disconnect();
        nodes.filter.disconnect();
        nodes.gain.disconnect();
      } catch {
        // ignore already-stopped nodes
      }
      this.stopTimer = null;
    }, 160);
  }

  // Soft airy exhale sound
  public playExhaleSound(intensity: number = 0.5) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const duration = 0.45 + intensity * 0.55;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(170, this.ctx.currentTime + duration);

      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      const targetGain = Math.min(0.22, 0.06 + intensity * 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start();
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {
      // ignore
    }
  }

  // Soft hollow puff sound for blowing a smoke ring
  public playSmokeRingSound() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const duration = 0.28;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(150, now + duration);
      filter.Q.setValueAtTime(3.2, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start();
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {
      // ignore
    }
  }

  // Refill chime sound
  public playRefillSound() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(329.63, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.3);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(now + 0.6);
    } catch {
      // ignore
    }
  }
}

export const soundManager = new HookahAudioEngine();
