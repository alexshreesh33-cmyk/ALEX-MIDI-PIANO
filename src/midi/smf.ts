import { clampMidiNote, clampVelocity } from './theory';

export interface SequencerNote {
  note: number; // 0..127
  step: number; // 0..stepCount-1
  velocity: number; // 1..127
  lengthSteps: number; // >= 1
}

export interface MidiSequenceExportInput {
  name?: string;
  bpm: number;
  stepCount: number;
  notes: SequencerNote[];
  channel?: number; // 0..15
  ticksPerQuarter?: number;
}

export interface DecodedMidiResult {
  bpm: number;
  stepCount: number;
  notes: SequencerNote[];
  trackName?: string;
}

export function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

export function decodeVlq(data: Uint8Array, offset: number): { value: number; nextOffset: number } {
  let value = 0;
  let pos = offset;
  while (pos < data.length) {
    const byte = data[pos++];
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      return { value, nextOffset: pos };
    }
    if (pos - offset > 4) {
      throw new Error('Invalid VLQ length in MIDI stream');
    }
  }
  throw new Error('Unexpected end of MIDI stream while decoding VLQ');
}

function writeUint32BE(arr: number[], value: number): void {
  arr.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
}

function writeUint16BE(arr: number[], value: number): void {
  arr.push((value >>> 8) & 0xff, value & 0xff);
}

function readUint32BE(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] << 24) |
      (data[offset + 1] << 16) |
      (data[offset + 2] << 8) |
      data[offset + 3]) >>>
    0
  );
}

function readUint16BE(data: Uint8Array, offset: number): number {
  return (data[offset] << 8) | data[offset + 1];
}

interface TimedMidiEvent {
  tick: number;
  order: number;
  bytes: number[];
}

/**
 * Encodes sequencer notes into a Standard MIDI File (SMF Type 0) binary Uint8Array.
 * Each step is treated as a 16th note (ticksPerQuarter / 4).
 */
export function encodeMidiFile(input: MidiSequenceExportInput): Uint8Array {
  const ticksPerQuarter = input.ticksPerQuarter ?? 480;
  const ticksPerStep = Math.max(1, Math.round(ticksPerQuarter / 4));
  const bpm = Math.max(20, Math.min(300, Math.round(input.bpm)));
  const channel = Math.max(0, Math.min(15, input.channel ?? 0));
  const microsecondsPerQuarter = Math.round(60_000_000 / bpm);

  const events: TimedMidiEvent[] = [];

  // Optional track name meta event (FF 03 len text)
  if (input.name && input.name.trim().length > 0) {
    const encoder = new TextEncoder();
    const textBytes = Array.from(encoder.encode(input.name.trim().slice(0, 64)));
    events.push({
      tick: 0,
      order: 0,
      bytes: [0xff, 0x03, ...encodeVlq(textBytes.length), ...textBytes],
    });
  }

  // Tempo meta event (FF 51 03 tt tt tt)
  events.push({
    tick: 0,
    order: 1,
    bytes: [
      0xff,
      0x51,
      0x03,
      (microsecondsPerQuarter >>> 16) & 0xff,
      (microsecondsPerQuarter >>> 8) & 0xff,
      microsecondsPerQuarter & 0xff,
    ],
  });

  // Time signature 4/4 (FF 58 04 04 02 18 08)
  events.push({
    tick: 0,
    order: 2,
    bytes: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08],
  });

  for (const item of input.notes) {
    const startTick = Math.max(0, Math.round(item.step * ticksPerStep));
    const durationTicks = Math.max(1, Math.round((item.lengthSteps || 1) * ticksPerStep));
    const endTick = startTick + durationTicks;
    const note = clampMidiNote(item.note);
    const velocity = clampVelocity(item.velocity);

    events.push({
      tick: startTick,
      order: 10,
      bytes: [0x90 | channel, note, velocity],
    });
    events.push({
      tick: endTick,
      order: 5, // Note Off before Note On if on identical tick
      bytes: [0x80 | channel, note, 0x00],
    });
  }

  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.order - b.order));

  const trackBytes: number[] = [];
  let lastTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    trackBytes.push(...encodeVlq(delta), ...ev.bytes);
  }

  // End of Track meta event (FF 2F 00)
  const totalEndTick = Math.max(lastTick, input.stepCount * ticksPerStep);
  const endDelta = Math.max(0, totalEndTick - lastTick);
  trackBytes.push(...encodeVlq(endDelta), 0xff, 0x2f, 0x00);

  const out: number[] = [];
  // MThd header
  out.push(0x4d, 0x54, 0x68, 0x64); // "MThd"
  writeUint32BE(out, 6);
  writeUint16BE(out, 0); // Format 0
  writeUint16BE(out, 1); // 1 track
  writeUint16BE(out, ticksPerQuarter);

  // MTrk header
  out.push(0x4d, 0x54, 0x72, 0x6b); // "MTrk"
  writeUint32BE(out, trackBytes.length);
  out.push(...trackBytes);

  return new Uint8Array(out);
}

/**
 * Decodes a Standard MIDI File (.mid) into quantized 16th-note sequencer notes.
 */
export function decodeMidiFile(data: Uint8Array): DecodedMidiResult {
  if (data.length < 14) {
    throw new Error('File is too small to be a valid Standard MIDI File');
  }
  const headerTag = String.fromCharCode(data[0], data[1], data[2], data[3]);
  if (headerTag !== 'MThd') {
    throw new Error('Invalid MIDI header (missing MThd)');
  }
  const headerLen = readUint32BE(data, 4);
  const trackCount = readUint16BE(data, 10);
  const division = readUint16BE(data, 12);
  if (division & 0x8000) {
    throw new Error('SMPTE timecode MIDI files are not supported');
  }
  const ticksPerQuarter = Math.max(1, division);
  const ticksPerStep = ticksPerQuarter / 4;

  let pos = 8 + headerLen;
  let bpm = 112;
  let trackName: string | undefined;
  const collectedNotes: SequencerNote[] = [];
  let maxStep = 15;

  for (let t = 0; t < trackCount && pos + 8 <= data.length; t++) {
    const chunkTag = String.fromCharCode(data[pos], data[pos + 1], data[pos + 2], data[pos + 3]);
    const chunkLen = readUint32BE(data, pos + 4);
    pos += 8;
    const trackEnd = Math.min(data.length, pos + chunkLen);

    if (chunkTag !== 'MTrk') {
      pos = trackEnd;
      continue;
    }

    let currentTick = 0;
    let runningStatus = 0;
    const activeNotes = new Map<string, { startTick: number; velocity: number }>();

    while (pos < trackEnd) {
      const vlq = decodeVlq(data, pos);
      currentTick += vlq.value;
      pos = vlq.nextOffset;
      if (pos >= trackEnd) break;

      let status = data[pos];
      if (status < 0x80) {
        if (runningStatus === 0) {
          throw new Error('Invalid running status in MIDI track');
        }
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) {
          runningStatus = status;
        }
      }

      if (status === 0xff) {
        // Meta event
        if (pos >= trackEnd) break;
        const metaType = data[pos++];
        const lenInfo = decodeVlq(data, pos);
        pos = lenInfo.nextOffset;
        const metaDataEnd = Math.min(trackEnd, pos + lenInfo.value);

        if (metaType === 0x51 && lenInfo.value === 3 && pos + 3 <= trackEnd) {
          const usPerQuarter = (data[pos] << 16) | (data[pos + 1] << 8) | data[pos + 2];
          if (usPerQuarter > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(60_000_000 / usPerQuarter)));
          }
        } else if (metaType === 0x03 && !trackName) {
          const decoder = new TextDecoder();
          trackName = decoder.decode(data.slice(pos, metaDataEnd)).trim();
        }
        pos = metaDataEnd;
        if (metaType === 0x2f) {
          break;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx event
        const lenInfo = decodeVlq(data, pos);
        pos = Math.min(trackEnd, lenInfo.nextOffset + lenInfo.value);
      } else {
        const messageType = status & 0xf0;
        const channel = status & 0x0f;
        const twoByteData = messageType !== 0xc0 && messageType !== 0xd0;
        const data1 = pos < trackEnd ? data[pos++] : 0;
        const data2 = twoByteData && pos < trackEnd ? data[pos++] : 0;

        if (messageType === 0x90 && data2 > 0) {
          const key = `${channel}:${data1}`;
          activeNotes.set(key, { startTick: currentTick, velocity: data2 });
        } else if (messageType === 0x80 || (messageType === 0x90 && data2 === 0)) {
          const key = `${channel}:${data1}`;
          const active = activeNotes.get(key);
          if (active) {
            activeNotes.delete(key);
            const step = Math.round(active.startTick / ticksPerStep);
            const lengthSteps = Math.max(
              1,
              Math.round((currentTick - active.startTick) / ticksPerStep)
            );
            if (step < 64) {
              collectedNotes.push({
                note: clampMidiNote(data1),
                step,
                velocity: clampVelocity(active.velocity),
                lengthSteps,
              });
              maxStep = Math.max(maxStep, step);
            }
          }
        }
      }
    }
    pos = trackEnd;
  }

  // Deduplicate identical (note, step) pairs keeping highest velocity
  const dedup = new Map<string, SequencerNote>();
  for (const n of collectedNotes) {
    const k = `${n.step}:${n.note}`;
    const prev = dedup.get(k);
    if (!prev || n.velocity > prev.velocity) {
      dedup.set(k, n);
    }
  }

  const stepCount = maxStep >= 16 ? 32 : 16;
  const clampedNotes = Array.from(dedup.values()).filter((n) => n.step < stepCount);

  return {
    bpm,
    stepCount,
    notes: clampedNotes,
    trackName,
  };
}
