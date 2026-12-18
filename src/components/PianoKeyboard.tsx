import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { isBlackKey, midiNoteToName } from '../midi/theory';

interface PianoKeyboardProps {
  baseOctave: number;
  activeNotes: Set<number>;
  sustain: boolean;
  onChangeOctave: (delta: number) => void;
  onToggleSustain: () => void;
  onNoteOn: (note: number) => void;
  onNoteOff: (note: number) => void;
}

const KEYBOARD_HINTS: Record<number, string> = {
  0: 'A',
  1: 'W',
  2: 'S',
  3: 'E',
  4: 'D',
  5: 'F',
  6: 'T',
  7: 'G',
  8: 'Y',
  9: 'H',
  10: 'U',
  11: 'J',
  12: 'K',
  13: 'O',
  14: 'L',
  15: 'P',
  16: ';',
  17: "'",
};

export function PianoKeyboard({
  baseOctave,
  activeNotes,
  sustain,
  onChangeOctave,
  onToggleSustain,
  onNoteOn,
  onNoteOff,
}: PianoKeyboardProps) {
  const keys = useMemo(() => {
    const startNote = (baseOctave + 1) * 12; // e.g., C3 = 48
    const list: { note: number; label: string; isBlack: boolean; hint?: string }[] = [];
    for (let offset = 0; offset <= 24; offset++) {
      const note = startNote + offset;
      if (note > 127) break;
      list.push({
        note,
        label: midiNoteToName(note),
        isBlack: isBlackKey(note),
        hint: KEYBOARD_HINTS[offset],
      });
    }
    return list;
  }, [baseOctave]);

  const whiteKeys = keys.filter((k) => !k.isBlack);

  return (
    <section
      aria-label="Playable MIDI piano keyboard"
      data-testid="piano-keyboard"
      className="rounded-xl border border-[#262A33] bg-[#16181D] p-3"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-semibold tracking-wide text-[#D0D5DD]">
            Live Keyboard
          </h2>
          <span className="font-mono text-xs text-[#8E96A4]">
            {midiNoteToName((baseOctave + 1) * 12)} – {midiNoteToName(Math.min(127, (baseOctave + 1) * 12 + 24))}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSustain}
            aria-pressed={sustain}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              sustain
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-[#2A2E37] bg-[#1D2027] text-[#9AA2B1] hover:text-[#F1F3F6]'
            }`}
          >
            Sustain {sustain ? 'On' : 'Off'}
          </button>

          <div className="flex items-center rounded-md border border-[#2A2E37] bg-[#1D2027]">
            <button
              type="button"
              onClick={() => onChangeOctave(-1)}
              disabled={baseOctave <= 1}
              aria-label="Octave down"
              className="p-1.5 text-[#9AA2B1] hover:text-[#F1F3F6] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="px-2 font-mono text-xs text-[#D0D5DD]">
              Oct {baseOctave}
            </span>
            <button
              type="button"
              onClick={() => onChangeOctave(1)}
              disabled={baseOctave >= 6}
              aria-label="Octave up"
              className="p-1.5 text-[#9AA2B1] hover:text-[#F1F3F6] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Piano Keybed */}
      <div className="relative h-[108px] w-full select-none overflow-x-auto">
        <div className="relative flex h-full min-w-[640px]">
          {whiteKeys.map((wk) => {
            const isPressed = activeNotes.has(wk.note);
            const sharpNote = wk.note + 1;
            const hasBlackAfter =
              isBlackKey(sharpNote) && keys.some((k) => k.note === sharpNote);
            const blackObj = hasBlackAfter
              ? keys.find((k) => k.note === sharpNote)
              : undefined;
            const blackPressed = blackObj ? activeNotes.has(blackObj.note) : false;

            return (
              <div key={wk.note} className="relative flex-1 h-full">
                <button
                  type="button"
                  aria-label={`Piano key ${wk.label}`}
                  aria-pressed={isPressed}
                  onMouseDown={() => onNoteOn(wk.note)}
                  onMouseUp={() => onNoteOff(wk.note)}
                  onMouseLeave={() => {
                    if (isPressed) onNoteOff(wk.note);
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    onNoteOn(wk.note);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    onNoteOff(wk.note);
                  }}
                  className={`flex h-full w-full flex-col items-center justify-end rounded-b-md border border-[#2C303A] pb-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${
                    isPressed
                      ? 'bg-amber-400 text-[#111215]'
                      : 'bg-[#ECEEF2] text-[#3B4252] hover:bg-white'
                  }`}
                >
                  {wk.hint && (
                    <span className="font-mono text-[10px] opacity-65">
                      {wk.hint}
                    </span>
                  )}
                  <span className="font-mono text-[11px] font-semibold">
                    {wk.label}
                  </span>
                </button>

                {blackObj && (
                  <button
                    type="button"
                    aria-label={`Piano key ${blackObj.label}`}
                    aria-pressed={blackPressed}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onNoteOn(blackObj.note);
                    }}
                    onMouseUp={(e) => {
                      e.stopPropagation();
                      onNoteOff(blackObj.note);
                    }}
                    onMouseLeave={() => {
                      if (blackPressed) onNoteOff(blackObj.note);
                    }}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onNoteOn(blackObj.note);
                    }}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onNoteOff(blackObj.note);
                    }}
                    className={`absolute -right-[30%] top-0 z-10 flex h-[60%] w-[60%] flex-col items-center justify-end rounded-b-md border border-[#0B0C0E] pb-1.5 shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      blackPressed
                        ? 'bg-amber-500 text-[#111215]'
                        : 'bg-[#1D2027] text-[#9AA2B1] hover:bg-[#282C36]'
                    }`}
                  >
                    {blackObj.hint && (
                      <span className="font-mono text-[9px]">{blackObj.hint}</span>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
