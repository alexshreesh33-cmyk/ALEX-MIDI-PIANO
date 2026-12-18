import { SequencerNote } from './smf';
import { ScaleId, clampMidiNote, clampVelocity, midiNoteToName } from './theory';

export type WaveformType = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface SynthParams {
  presetId: string;
  waveform: WaveformType;
  subWaveform: WaveformType;
  subMix: number; // 0..1
  detuneCents: number; // 0..40
  attack: number; // 0.005..1.5 s
  decay: number; // 0.05..1.5 s
  sustain: number; // 0..1
  release: number; // 0.05..2.5 s
  filterCutoff: number; // 150..12000 Hz
  filterResonance: number; // 0.5..14
  delayMix: number; // 0..0.6
  delayTime: number; // 0.08..0.6 s
  masterVolume: number; // 0..1
}

export interface SynthPreset {
  id: string;
  name: string;
  category: string;
  params: Omit<SynthParams, 'presetId' | 'masterVolume'>;
}

export const SYNTH_PRESETS: SynthPreset[] = [
  {
    id: 'warm_rhodes',
    name: 'Warm Rhodes',
    category: 'Electric Keys',
    params: {
      waveform: 'triangle',
      subWaveform: 'sine',
      subMix: 0.45,
      detuneCents: 6,
      attack: 0.012,
      decay: 0.42,
      sustain: 0.48,
      release: 0.55,
      filterCutoff: 3400,
      filterResonance: 1.8,
      delayMix: 0.22,
      delayTime: 0.28,
    },
  },
  {
    id: 'harmonium_reed',
    name: 'Harmonium Reed',
    category: 'Acoustic Reed',
    params: {
      waveform: 'sawtooth',
      subWaveform: 'triangle',
      subMix: 0.5,
      detuneCents: 14,
      attack: 0.05,
      decay: 0.25,
      sustain: 0.85,
      release: 0.28,
      filterCutoff: 2400,
      filterResonance: 2.5,
      delayMix: 0.14,
      delayTime: 0.22,
    },
  },
  {
    id: 'analog_lead',
    name: 'Analog Saw Lead',
    category: 'Lead Synth',
    params: {
      waveform: 'sawtooth',
      subWaveform: 'square',
      subMix: 0.35,
      detuneCents: 18,
      attack: 0.01,
      decay: 0.2,
      sustain: 0.72,
      release: 0.3,
      filterCutoff: 5200,
      filterResonance: 4.2,
      delayMix: 0.26,
      delayTime: 0.32,
    },
  },
  {
    id: 'pluck_harp',
    name: 'Pluck Harp',
    category: 'Plucked',
    params: {
      waveform: 'triangle',
      subWaveform: 'sawtooth',
      subMix: 0.25,
      detuneCents: 5,
      attack: 0.005,
      decay: 0.35,
      sustain: 0.12,
      release: 0.45,
      filterCutoff: 4100,
      filterResonance: 2.0,
      delayMix: 0.32,
      delayTime: 0.25,
    },
  },
  {
    id: 'sub_bass',
    name: 'Deep Sub Bass',
    category: 'Bass',
    params: {
      waveform: 'sine',
      subWaveform: 'triangle',
      subMix: 0.4,
      detuneCents: 3,
      attack: 0.008,
      decay: 0.28,
      sustain: 0.65,
      release: 0.2,
      filterCutoff: 950,
      filterResonance: 3.0,
      delayMix: 0.0,
      delayTime: 0.2,
    },
  },
  {
    id: 'ethereal_pad',
    name: 'Ethereal Pad',
    category: 'Atmosphere',
    params: {
      waveform: 'sawtooth',
      subWaveform: 'sine',
      subMix: 0.6,
      detuneCents: 22,
      attack: 0.38,
      decay: 0.6,
      sustain: 0.82,
      release: 1.4,
      filterCutoff: 1950,
      filterResonance: 1.5,
      delayMix: 0.38,
      delayTime: 0.38,
    },
  },
];

export interface SavedPattern {
  id: string;
  name: string;
  bpm: number;
  stepCount: number;
  scaleId: ScaleId;
  rootPitchClass: number;
  presetId: string;
  notes: SequencerNote[];
  updatedAt: string;
  isFactory?: boolean;
}

export const FACTORY_PATTERNS: SavedPattern[] = [
  {
    id: 'factory_yaman_groove',
    name: 'Himalayan Yaman Groove',
    bpm: 112,
    stepCount: 16,
    scaleId: 'raga_yaman',
    rootPitchClass: 0,
    presetId: 'warm_rhodes',
    updatedAt: '2026-12-01T00:00:00Z',
    isFactory: true,
    notes: [
      { note: 60, step: 0, velocity: 108, lengthSteps: 1 },
      { note: 64, step: 0, velocity: 92, lengthSteps: 1 },
      { note: 67, step: 2, velocity: 88, lengthSteps: 1 },
      { note: 66, step: 4, velocity: 102, lengthSteps: 1 },
      { note: 71, step: 6, velocity: 94, lengthSteps: 1 },
      { note: 72, step: 8, velocity: 112, lengthSteps: 1 },
      { note: 67, step: 8, velocity: 90, lengthSteps: 1 },
      { note: 69, step: 10, velocity: 96, lengthSteps: 1 },
      { note: 66, step: 12, velocity: 100, lengthSteps: 1 },
      { note: 64, step: 14, velocity: 86, lengthSteps: 1 },
      { note: 55, step: 12, velocity: 98, lengthSteps: 1 },
    ],
  },
  {
    id: 'factory_ambient_arp',
    name: 'Midnight Pluck Arp',
    bpm: 98,
    stepCount: 16,
    scaleId: 'minor',
    rootPitchClass: 9,
    presetId: 'pluck_harp',
    updatedAt: '2026-12-01T00:00:00Z',
    isFactory: true,
    notes: [
      { note: 57, step: 0, velocity: 110, lengthSteps: 1 },
      { note: 64, step: 1, velocity: 82, lengthSteps: 1 },
      { note: 67, step: 2, velocity: 94, lengthSteps: 1 },
      { note: 72, step: 4, velocity: 105, lengthSteps: 1 },
      { note: 69, step: 6, velocity: 88, lengthSteps: 1 },
      { note: 67, step: 8, velocity: 100, lengthSteps: 1 },
      { note: 64, step: 10, velocity: 84, lengthSteps: 1 },
      { note: 60, step: 12, velocity: 102, lengthSteps: 1 },
      { note: 64, step: 14, velocity: 90, lengthSteps: 1 },
      { note: 69, step: 15, velocity: 78, lengthSteps: 1 },
    ],
  },
  {
    id: 'factory_bhairav_pulse',
    name: 'Morning Bhairav Drone',
    bpm: 92,
    stepCount: 16,
    scaleId: 'raga_bhairav',
    rootPitchClass: 0,
    presetId: 'harmonium_reed',
    updatedAt: '2026-12-01T00:00:00Z',
    isFactory: true,
    notes: [
      { note: 60, step: 0, velocity: 105, lengthSteps: 2 },
      { note: 67, step: 0, velocity: 88, lengthSteps: 2 },
      { note: 61, step: 4, velocity: 96, lengthSteps: 1 },
      { note: 64, step: 6, velocity: 100, lengthSteps: 1 },
      { note: 65, step: 8, velocity: 106, lengthSteps: 1 },
      { note: 68, step: 10, velocity: 92, lengthSteps: 1 },
      { note: 71, step: 12, velocity: 98, lengthSteps: 1 },
      { note: 64, step: 14, velocity: 84, lengthSteps: 1 },
    ],
  },
];

export function toggleSequencerNote(
  notes: SequencerNote[],
  note: number,
  step: number,
  defaultVelocity = 100
): SequencerNote[] {
  const targetNote = clampMidiNote(note);
  const existingIndex = notes.findIndex((n) => n.note === targetNote && n.step === step);
  if (existingIndex !== -1) {
    return notes.filter((_, idx) => idx !== existingIndex);
  }
  return [
    ...notes,
    {
      note: targetNote,
      step,
      velocity: clampVelocity(defaultVelocity),
      lengthSteps: 1,
    },
  ];
}

export function setSequencerNoteVelocity(
  notes: SequencerNote[],
  note: number,
  step: number,
  velocity: number
): SequencerNote[] {
  const clampedVel = clampVelocity(velocity);
  return notes.map((n) =>
    n.note === note && n.step === step ? { ...n, velocity: clampedVel } : n
  );
}

export function resizePatternSteps(notes: SequencerNote[], newStepCount: number): SequencerNote[] {
  if (newStepCount === 32) {
    // Duplicate 16-step pattern into steps 16..31 if none exist there yet
    const hasUpper = notes.some((n) => n.step >= 16);
    if (hasUpper) return notes.filter((n) => n.step < 32);
    const mirrored = notes.map((n) => ({ ...n, step: n.step + 16 }));
    return [...notes, ...mirrored];
  }
  return notes.filter((n) => n.step < newStepCount);
}

export function transposePatternNotes(notes: SequencerNote[], semitones: number): SequencerNote[] {
  return notes.map((n) => ({
    ...n,
    note: clampMidiNote(n.note + semitones),
  }));
}

export interface MidiPacketLog {
  id: string;
  timestampMs: number;
  timeLabel: string;
  direction: 'IN' | 'OUT' | 'INT';
  source: string;
  channel: number;
  type: 'Note On' | 'Note Off' | 'Control Change' | 'Clock';
  detail: string;
  rawHex: string;
  velocityOrValue: number;
}

export function formatMidiHex(bytes: number[]): string {
  return bytes.map((b) => '0x' + (b & 0xff).toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function parseRawMidiMessage(
  data: Uint8Array | number[],
  source: string,
  direction: 'IN' | 'OUT' | 'INT',
  nowMs = Date.now()
): MidiPacketLog | null {
  if (data.length === 0) return null;
  const status = data[0];
  const msgType = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const d1 = data[1] ?? 0;
  const d2 = data[2] ?? 0;

  let type: MidiPacketLog['type'] | null = null;
  let detail = '';

  if (msgType === 0x90 && d2 > 0) {
    type = 'Note On';
    detail = `${midiNoteToName(d1)} (#${d1})`;
  } else if (msgType === 0x80 || (msgType === 0x90 && d2 === 0)) {
    type = 'Note Off';
    detail = `${midiNoteToName(d1)} (#${d1})`;
  } else if (msgType === 0xb0) {
    type = 'Control Change';
    detail = `CC #${d1} = ${d2}`;
  } else {
    return null;
  }

  const d = new Date(nowMs);
  const timeLabel = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(
    2,
    '0'
  )}.${String(d.getMilliseconds()).padStart(3, '0')}`;

  return {
    id: `${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
    timestampMs: nowMs,
    timeLabel,
    direction,
    source,
    channel,
    type,
    detail,
    rawHex: formatMidiHex(Array.from(data).slice(0, 3)),
    velocityOrValue: d2,
  };
}
