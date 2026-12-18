import { SynthParams, SYNTH_PRESETS } from '../midi/sequencer';
import { midiNoteToFrequency } from '../midi/theory';

interface ActiveVoice {
  note: number;
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc2Gain: GainNode;
  filter: BiquadFilterNode;
  envGain: GainNode;
  released: boolean;
}

class PolySynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private activeVoices = new Map<number, ActiveVoice>();
  private sustainedNotes = new Set<number>();
  private sustainPedalDown = false;

  private params: SynthParams = {
    presetId: SYNTH_PRESETS[0].id,
    ...SYNTH_PRESETS[0].params,
    masterVolume: 0.78,
  };

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.params.masterVolume;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1 - this.params.delayMix * 0.5;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.params.delayMix;

      this.delayNode = this.ctx.createDelay(1.5);
      this.delayNode.delayTime.value = this.params.delayTime;

      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.34;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.82;

      // Routing: Voices -> Dry & Delay -> Compressor -> Master -> Analyser -> Destination
      this.dryGain.connect(this.compressor);
      this.delayNode.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayNode.connect(this.wetGain);
      this.wetGain.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public updateParams(next: SynthParams): void {
    this.params = { ...next };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(next.masterVolume, now, 0.015);
    }
    if (this.wetGain && this.dryGain) {
      this.wetGain.gain.setTargetAtTime(next.delayMix, now, 0.02);
      this.dryGain.gain.setTargetAtTime(1 - next.delayMix * 0.45, now, 0.02);
    }
    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(next.delayTime, now, 0.03);
    }
    for (const voice of this.activeVoices.values()) {
      voice.filter.frequency.setTargetAtTime(next.filterCutoff, now, 0.02);
      voice.filter.Q.setTargetAtTime(next.filterResonance, now, 0.02);
    }
  }

  public setSustain(down: boolean): void {
    this.sustainPedalDown = down;
    if (!down) {
      for (const note of Array.from(this.sustainedNotes)) {
        this.sustainedNotes.delete(note);
        this.releaseVoice(note);
      }
    }
  }

  public noteOn(note: number, velocity = 100): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.delayNode) return;

    this.sustainedNotes.delete(note);
    if (this.activeVoices.has(note)) {
      this.forceStopVoice(note);
    }

    const now = ctx.currentTime;
    const freq = midiNoteToFrequency(note);
    const velGain = Math.max(0.05, Math.min(1, velocity / 127)) * 0.36;

    const osc1 = ctx.createOscillator();
    osc1.type = this.params.waveform;
    osc1.frequency.setValueAtTime(freq, now);
    osc1.detune.setValueAtTime(-this.params.detuneCents * 0.5, now);

    const osc2 = ctx.createOscillator();
    osc2.type = this.params.subWaveform;
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(this.params.detuneCents * 0.5, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(this.params.subMix, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.params.filterCutoff, now);
    filter.Q.setValueAtTime(this.params.filterResonance, now);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(velGain, now + Math.max(0.005, this.params.attack));
    const sustainLevel = Math.max(0.0001, velGain * this.params.sustain);
    envGain.gain.exponentialRampToValueAtTime(
      sustainLevel,
      now + Math.max(0.005, this.params.attack) + Math.max(0.02, this.params.decay)
    );

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(envGain);
    envGain.connect(this.dryGain);
    envGain.connect(this.delayNode);

    osc1.start(now);
    osc2.start(now);

    this.activeVoices.set(note, {
      note,
      osc1,
      osc2,
      osc2Gain,
      filter,
      envGain,
      released: false,
    });
  }

  public noteOff(note: number): void {
    if (this.sustainPedalDown) {
      if (this.activeVoices.has(note)) {
        this.sustainedNotes.add(note);
      }
      return;
    }
    this.releaseVoice(note);
  }

  public triggerNote(note: number, velocity: number, durationSec: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.delayNode) return;

    const now = ctx.currentTime;
    const freq = midiNoteToFrequency(note);
    const velGain = Math.max(0.05, Math.min(1, velocity / 127)) * 0.34;
    const attack = Math.max(0.005, Math.min(this.params.attack, durationSec * 0.5));
    const release = Math.max(0.04, this.params.release);

    const osc1 = ctx.createOscillator();
    osc1.type = this.params.waveform;
    osc1.frequency.setValueAtTime(freq, now);
    osc1.detune.setValueAtTime(-this.params.detuneCents * 0.5, now);

    const osc2 = ctx.createOscillator();
    osc2.type = this.params.subWaveform;
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(this.params.detuneCents * 0.5, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(this.params.subMix, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.params.filterCutoff, now);
    filter.Q.setValueAtTime(this.params.filterResonance, now);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(velGain, now + attack);
    const sustainTarget = Math.max(0.0001, velGain * this.params.sustain);
    envGain.gain.exponentialRampToValueAtTime(sustainTarget, now + attack + Math.max(0.02, this.params.decay));
    envGain.gain.setValueAtTime(sustainTarget, now + durationSec);
    envGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + release);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(envGain);
    envGain.connect(this.dryGain);
    envGain.connect(this.delayNode);

    const stopAt = now + durationSec + release + 0.04;
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  public playMetronomeClick(accent: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    gain.gain.setValueAtTime(accent ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public allNotesOff(): void {
    this.sustainedNotes.clear();
    for (const note of Array.from(this.activeVoices.keys())) {
      this.forceStopVoice(note);
    }
  }

  public getWaveformData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  private releaseVoice(note: number): void {
    const voice = this.activeVoices.get(note);
    if (!voice || voice.released || !this.ctx) return;
    voice.released = true;
    const now = this.ctx.currentTime;
    const release = Math.max(0.03, this.params.release);
    voice.envGain.gain.cancelScheduledValues(now);
    voice.envGain.gain.setValueAtTime(Math.max(0.0001, voice.envGain.gain.value), now);
    voice.envGain.gain.exponentialRampToValueAtTime(0.0001, now + release);
    const stopAt = now + release + 0.04;
    voice.osc1.stop(stopAt);
    voice.osc2.stop(stopAt);
    window.setTimeout(() => {
      const current = this.activeVoices.get(note);
      if (current === voice) {
        this.activeVoices.delete(note);
      }
    }, (release + 0.06) * 1000);
  }

  private forceStopVoice(note: number): void {
    const voice = this.activeVoices.get(note);
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      voice.envGain.gain.cancelScheduledValues(now);
      voice.envGain.gain.setValueAtTime(0.0001, now);
      voice.osc1.stop(now + 0.01);
      voice.osc2.stop(now + 0.01);
    } catch {
      // Ignore already-stopped oscillators
    }
    this.activeVoices.delete(note);
  }
}

export const synthEngine = new PolySynthEngine();
