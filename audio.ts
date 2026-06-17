// Sophisticated Web Audio Synth for UI Sound Effects (No external dependencies)
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = true;

  constructor() {
    // Lazy initialized when user first interacts or toggles
  }

  public isMuted() {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted && !this.ctx) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch (e) {
        console.warn("Web Audio API not supported", e);
      }
    }
  }

  // Soft high-tech digital click for general toggles
  public playClick() {
    if (this.muted || !this.ctx) return;
    try {
      this.resumeContext();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.06);
    } catch (err) {
      // Ignored
    }
  }

  // Beautiful cold shimmery freeze sweep for Snowflakes
  public playSnowSweep() {
    if (this.muted || !this.ctx) return;
    try {
      this.resumeContext();
      const now = this.ctx.currentTime;
      
      // Multi-oscillator cluster for rich magical shimmer
      const frequencies = [880, 1109, 1318, 1760];
      
      frequencies.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.03);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.8 + idx * 0.05);
        
        gain.gain.setValueAtTime(0.02, now + idx * 0.03);
        gain.gain.linearRampToValueAtTime(0.04, now + 0.2);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2 + idx * 0.1);
        
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        
        osc.start(now + idx * 0.03);
        osc.stop(now + 1.5 + idx * 0.1);
      });
    } catch (err) {
      // Ignored
    }
  }

  // Pleasant bubble float/pop sweep for balloons
  public playBalloonFloat() {
    if (this.muted || !this.ctx) return;
    try {
      this.resumeContext();
      const now = this.ctx.currentTime;

      // Soft low warm hum that ascends gently
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.6);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(now + 0.9);

      // Play occasional bubble POPs
      for (let i = 0; i < 4; i++) {
        const popTime = now + 0.1 + i * 0.18;
        const popOsc = this.ctx.createOscillator();
        const popGain = this.ctx.createGain();

        popOsc.type = 'sine';
        popOsc.frequency.setValueAtTime(600 + i * 150, popTime);
        popOsc.frequency.exponentialRampToValueAtTime(1200 + i * 200, popTime + 0.03);

        popGain.gain.setValueAtTime(0.03, popTime);
        popGain.gain.exponentialRampToValueAtTime(0.0001, popTime + 0.04);

        popOsc.connect(popGain);
        popGain.connect(this.ctx.destination);

        popOsc.start(popTime);
        popOsc.stop(popTime + 0.05);
      }
    } catch (err) {
      // Ignored
    }
  }

  private resumeContext() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }
}

export const audio = new SoundEngine();
