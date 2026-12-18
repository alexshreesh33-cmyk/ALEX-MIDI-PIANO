import test from 'node:test';
import assert from 'node:assert/strict';
import {
  midiNoteToFrequency,
  midiNoteToName,
  nameToMidiNote,
  isNoteInScale,
  quantizeNoteToScale,
  buildScaleChord,
  isBlackKey,
} from './theory';
import { encodeVlq, decodeVlq, encodeMidiFile, decodeMidiFile } from './smf';
import {
  toggleSequencerNote,
  resizePatternSteps,
  transposePatternNotes,
  parseRawMidiMessage,
  FACTORY_PATTERNS,
} from './sequencer';

test('theory: MIDI note <-> name and frequency math', () => {
  assert.equal(midiNoteToName(60), 'C4');
  assert.equal(midiNoteToName(69), 'A4');
  assert.equal(nameToMidiNote('C4'), 60);
  assert.equal(nameToMidiNote('F#3'), 54);
  assert.equal(nameToMidiNote('Bb4'), 70);
  assert.ok(Math.abs(midiNoteToFrequency(69) - 440) < 0.0001);
  assert.ok(Math.abs(midiNoteToFrequency(60) - 261.625565) < 0.001);
  assert.equal(isBlackKey(61), true);
  assert.equal(isBlackKey(60), false);
});

test('theory: scale membership, quantization, and chord generation', () => {
  // C Major: C D E F G A B
  assert.equal(isNoteInScale(60, 0, 'major'), true);
  assert.equal(isNoteInScale(61, 0, 'major'), false);
  // Raga Yaman includes F# (66) instead of F (65)
  assert.equal(isNoteInScale(66, 0, 'raga_yaman'), true);
  assert.equal(isNoteInScale(65, 0, 'raga_yaman'), false);
  // Quantize C#4 in C Major -> D4 (62) or C4 (60)
  const q = quantizeNoteToScale(61, 0, 'major');
  assert.equal(isNoteInScale(q, 0, 'major'), true);
  // C Major triad from C4
  assert.deepEqual(buildScaleChord(60, 0, 'major', 3), [60, 64, 67]);
});

test('smf: VLQ encode/decode round-trip', () => {
  for (const val of [0, 127, 128, 480, 16383, 100000]) {
    const encoded = encodeVlq(val);
    const decoded = decodeVlq(new Uint8Array(encoded), 0);
    assert.equal(decoded.value, val);
    assert.equal(decoded.nextOffset, encoded.length);
  }
});

test('smf: Standard MIDI File binary encode -> decode round-trip', () => {
  const sample = FACTORY_PATTERNS[0];
  const bytes = encodeMidiFile({
    name: sample.name,
    bpm: sample.bpm,
    stepCount: sample.stepCount,
    notes: sample.notes,
  });

  // Check MThd & MTrk magic headers
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'MThd');
  assert.equal(String.fromCharCode(...bytes.slice(14, 18)), 'MTrk');

  const decoded = decodeMidiFile(bytes);
  assert.equal(decoded.bpm, sample.bpm);
  assert.equal(decoded.trackName, sample.name);
  assert.equal(decoded.notes.length, sample.notes.length);

  for (const orig of sample.notes) {
    const match = decoded.notes.find((n) => n.note === orig.note && n.step === orig.step);
    assert.ok(match, `Missing decoded note ${orig.note} at step ${orig.step}`);
    assert.equal(match.velocity, orig.velocity);
  }
});

test('sequencer: toggle, resize, transpose, and raw MIDI packet parsing', () => {
  let notes = toggleSequencerNote([], 60, 0, 110);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].velocity, 110);

  // Toggle same note off
  notes = toggleSequencerNote(notes, 60, 0);
  assert.equal(notes.length, 0);

  // Resize 16 -> 32 duplicates notes cleanly
  const base = [{ note: 60, step: 2, velocity: 100, lengthSteps: 1 }];
  const expanded = resizePatternSteps(base, 32);
  assert.equal(expanded.length, 2);
  assert.equal(expanded[1].step, 18);

  const transposed = transposePatternNotes(base, 5);
  assert.equal(transposed[0].note, 65);

  const noteOn = parseRawMidiMessage([0x90, 60, 100], 'USB Keystation', 'IN', 1000);
  assert.ok(noteOn);
  assert.equal(noteOn.type, 'Note On');
  assert.equal(noteOn.detail, 'C4 (#60)');
  assert.equal(noteOn.rawHex, '0x90 0x3C 0x64');

  // Note On with velocity 0 is treated as Note Off per MIDI spec
  const noteOffZero = parseRawMidiMessage([0x90, 60, 0], 'USB Keystation', 'IN', 1050);
  assert.ok(noteOffZero);
  assert.equal(noteOffZero.type, 'Note Off');
});
