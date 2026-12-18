export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export type NoteName = (typeof NOTE_NAMES)[number];

export type ScaleId =
  | 'chromatic'
  | 'major'
  | 'minor'
  | 'pentatonic_major'
  | 'pentatonic_minor'
  | 'dorian'
  | 'raga_yaman'
  | 'raga_bhairav';

export interface ScaleDefinition {
  id: ScaleId;
  name: string;
  intervals: number[];
}

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  chromatic: {
    id: 'chromatic',
    name: 'Chromatic',
    intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  },
  major: {
    id: 'major',
    name: 'Major (Ionian)',
    intervals: [0, 2, 4, 5, 7, 9, 11],
  },
  minor: {
    id: 'minor',
    name: 'Natural Minor',
    intervals: [0, 2, 3, 5, 7, 8, 10],
  },
  pentatonic_major: {
    id: 'pentatonic_major',
    name: 'Major Pentatonic',
    intervals: [0, 2, 4, 7, 9],
  },
  pentatonic_minor: {
    id: 'pentatonic_minor',
    name: 'Minor Pentatonic',
    intervals: [0, 3, 5, 7, 10],
  },
  dorian: {
    id: 'dorian',
    name: 'Dorian Mode',
    intervals: [0, 2, 3, 5, 7, 9, 10],
  },
  raga_yaman: {
    id: 'raga_yaman',
    name: 'Raga Yaman (Lydian)',
    intervals: [0, 2, 4, 6, 7, 9, 11],
  },
  raga_bhairav: {
    id: 'raga_bhairav',
    name: 'Raga Bhairav',
    intervals: [0, 1, 4, 5, 7, 8, 11],
  },
};

export function clampMidiNote(note: number): number {
  return Math.max(0, Math.min(127, Math.round(note)));
}

export function clampVelocity(velocity: number): number {
  return Math.max(1, Math.min(127, Math.round(velocity)));
}

export function midiNoteToFrequency(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function midiNoteToName(note: number): string {
  const clamped = clampMidiNote(note);
  const pitchClass = clamped % 12;
  const octave = Math.floor(clamped / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

export function nameToMidiNote(name: string): number | null {
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name.trim());
  if (!match) return null;
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Number(match[3]);
  const baseIndex = NOTE_NAMES.indexOf(letter as NoteName);
  if (baseIndex === -1) return null;
  let offset = 0;
  if (accidental === '#') offset = 1;
  if (accidental === 'b') offset = -1;
  const midi = (octave + 1) * 12 + baseIndex + offset;
  if (midi < 0 || midi > 127) return null;
  return midi;
}

export function isBlackKey(note: number): boolean {
  const pc = ((note % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

export function isNoteInScale(note: number, rootPitchClass: number, scaleId: ScaleId): boolean {
  const scale = SCALES[scaleId];
  if (!scale) return true;
  const pc = (((note - rootPitchClass) % 12) + 12) % 12;
  return scale.intervals.includes(pc);
}

export function quantizeNoteToScale(note: number, rootPitchClass: number, scaleId: ScaleId): number {
  const clamped = clampMidiNote(note);
  if (isNoteInScale(clamped, rootPitchClass, scaleId)) return clamped;
  for (let dist = 1; dist <= 6; dist++) {
    if (clamped + dist <= 127 && isNoteInScale(clamped + dist, rootPitchClass, scaleId)) {
      return clamped + dist;
    }
    if (clamped - dist >= 0 && isNoteInScale(clamped - dist, rootPitchClass, scaleId)) {
      return clamped - dist;
    }
  }
  return clamped;
}

export function buildScaleChord(
  rootNote: number,
  rootPitchClass: number,
  scaleId: ScaleId,
  voices = 3
): number[] {
  const scale = SCALES[scaleId];
  if (!scale || scale.intervals.length === 0) return [clampMidiNote(rootNote)];
  // Build diatonic triad/7th by stepping every 2 degrees in the selected scale
  const allScaleNotes: number[] = [];
  for (let n = Math.max(0, rootNote - 12); n <= Math.min(127, rootNote + 24); n++) {
    if (isNoteInScale(n, rootPitchClass, scaleId)) {
      allScaleNotes.push(n);
    }
  }
  const quantizedRoot = quantizeNoteToScale(rootNote, rootPitchClass, scaleId);
  const startIdx = allScaleNotes.indexOf(quantizedRoot);
  if (startIdx === -1) return [quantizedRoot];
  const stepStride = scale.intervals.length >= 6 ? 2 : 1;
  const chord: number[] = [];
  for (let v = 0; v < voices; v++) {
    const idx = startIdx + v * stepStride;
    if (idx < allScaleNotes.length) {
      chord.push(allScaleNotes[idx]);
    }
  }
  return chord;
}
