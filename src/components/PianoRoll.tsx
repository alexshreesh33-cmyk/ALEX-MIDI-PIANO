import { useMemo, useState } from 'react';
import { SequencerNote } from '../midi/smf';
import { ScaleId, isBlackKey, isNoteInScale, midiNoteToName } from '../midi/theory';

interface PianoRollProps {
  notes: SequencerNote[];
  stepCount: number;
  currentStep: number | null;
  baseOctave: number;
  scaleId: ScaleId;
  rootPitchClass: number;
  activeNotes: Set<number>;
  chordMode: boolean;
  onToggleStepNote: (note: number, step: number) => void;
  onAuditionNote: (note: number) => void;
  onReleaseAudition: (note: number) => void;
  onUpdateVelocity: (note: number, step: number, velocity: number) => void;
}

export function PianoRoll({
  notes,
  stepCount,
  currentStep,
  baseOctave,
  scaleId,
  rootPitchClass,
  activeNotes,
  chordMode,
  onToggleStepNote,
  onAuditionNote,
  onReleaseAudition,
  onUpdateVelocity,
}: PianoRollProps) {
  const [selectedCell, setSelectedCell] = useState<{ note: number; step: number } | null>(null);

  // Show 2 full octaves (24 rows) descending from top note down to baseOctave C
  const rowNotes = useMemo(() => {
    const lowMidi = (baseOctave + 1) * 12; // e.g. baseOctave=3 => C3 (48)
    const rows: number[] = [];
    for (let i = 23; i >= 0; i--) {
      const n = lowMidi + i;
      if (n <= 127) rows.push(n);
    }
    return rows;
  }, [baseOctave]);

  const noteLookup = useMemo(() => {
    const map = new Map<string, SequencerNote>();
    for (const n of notes) {
      map.set(`${n.note}:${n.step}`, n);
    }
    return map;
  }, [notes]);

  const selectedNoteObj = selectedCell
    ? noteLookup.get(`${selectedCell.note}:${selectedCell.step}`) ?? null
    : null;

  return (
    <section
      aria-label="Polyphonic step sequencer"
      data-testid="piano-roll"
      className="flex flex-col rounded-xl border border-[#262A33] bg-[#16181D] overflow-hidden"
    >
      {/* Unified Scrollable Piano Roll (Header + Body share horizontal scroll) */}
      <div className="max-h-[296px] overflow-auto">
        <div className="min-w-[714px]">
          {/* Step Header Row */}
          <div className="sticky top-0 z-20 flex items-center border-b border-[#262A33] bg-[#1B1E25]">
            <div className="sticky left-0 z-30 w-[74px] shrink-0 border-r border-[#262A33] bg-[#1B1E25] px-2.5 py-1.5 text-[11px] font-medium text-[#8E96A4]">
              Pitch
            </div>
            <div
              className="grid flex-1"
              style={{ gridTemplateColumns: `repeat(${stepCount}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: stepCount }, (_, stepIdx) => {
                const isBeatStart = stepIdx % 4 === 0;
                const isCurrent = currentStep === stepIdx;
                return (
                  <div
                    key={stepIdx}
                    className={`flex items-center justify-center border-r border-[#262A33]/70 py-1.5 font-mono text-[11px] transition-colors ${
                      isCurrent
                        ? 'bg-amber-500/25 font-semibold text-amber-300'
                        : isBeatStart
                        ? 'bg-[#20242C] font-semibold text-[#D0D5DD]'
                        : 'text-[#6D7584]'
                    }`}
                  >
                    {stepIdx + 1}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grid Rows */}
          <div>
            {rowNotes.map((midiNote) => {
              const noteLabel = midiNoteToName(midiNote);
              const black = isBlackKey(midiNote);
              const inScale = isNoteInScale(midiNote, rootPitchClass, scaleId);
              const isPlaying = activeNotes.has(midiNote);
              const isRoot = ((midiNote - rootPitchClass) % 12 + 12) % 12 === 0;
              const isC = midiNote % 12 === 0;

              return (
                <div
                  key={midiNote}
                  className={`flex h-6 border-b ${
                    isC ? 'border-[#313644]' : 'border-[#20242C]'
                  }`}
                >
                  {/* Sticky Left Pitch Key */}
                  <button
                    type="button"
                    onMouseDown={() => onAuditionNote(midiNote)}
                    onMouseUp={() => onReleaseAudition(midiNote)}
                    onMouseLeave={() => {
                      if (activeNotes.has(midiNote)) onReleaseAudition(midiNote);
                    }}
                    aria-label={`Audition ${noteLabel}`}
                    className={`sticky left-0 z-10 flex h-full w-[74px] shrink-0 items-center justify-between border-r border-[#262A33] px-2 text-left font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-500 ${
                      isPlaying
                        ? 'bg-amber-500 text-[#111215] font-semibold'
                        : black
                        ? 'bg-[#121418] text-[#8E96A4] hover:bg-[#1E2128]'
                        : 'bg-[#1A1D24] text-[#D0D5DD] hover:bg-[#232730]'
                    }`}
                  >
                    <span className={isRoot ? 'text-amber-400 font-semibold' : ''}>{noteLabel}</span>
                    {scaleId !== 'chromatic' && inScale && (
                      <span className="text-[10px] text-amber-500/80" aria-hidden="true">
                        {isRoot ? 'R' : '•'}
                      </span>
                    )}
                  </button>

                  {/* Step Matrix Cells */}
                  <div
                    className="grid flex-1"
                    style={{ gridTemplateColumns: `repeat(${stepCount}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: stepCount }, (_, stepIdx) => {
                      const found = noteLookup.get(`${midiNote}:${stepIdx}`);
                      const isActive = Boolean(found);
                      const isBeatDivider = stepIdx % 4 === 0;
                      const isCurrent = currentStep === stepIdx;
                      const isSelected =
                        selectedCell?.note === midiNote && selectedCell?.step === stepIdx;

                      const bgClass = isActive
                        ? isCurrent
                          ? 'bg-amber-400 shadow-inner'
                          : 'bg-amber-500 hover:bg-amber-400'
                        : isCurrent
                        ? 'bg-amber-500/12'
                        : inScale
                        ? isBeatDivider
                          ? 'bg-[#1B1E25] hover:bg-[#262B35]'
                          : 'bg-[#171A20] hover:bg-[#222730]'
                        : 'bg-[#121418] hover:bg-[#1B1E25]';

                      return (
                        <button
                          key={stepIdx}
                          type="button"
                          aria-label={`${isActive ? 'Remove' : 'Add'} ${noteLabel} at step ${stepIdx + 1}`}
                          aria-pressed={isActive}
                          onClick={() => {
                            onToggleStepNote(midiNote, stepIdx);
                            if (!isActive) {
                              setSelectedCell({ note: midiNote, step: stepIdx });
                            } else if (isSelected) {
                              setSelectedCell(null);
                            }
                          }}
                          className={`relative h-full w-full border-r ${
                            isBeatDivider ? 'border-l border-l-[#2E3440] border-r-[#232730]' : 'border-r-[#20242C]'
                          } transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-amber-300 ${bgClass}`}
                        >
                          {isActive && found && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-[3px] bottom-[2px] h-[3px] rounded-full bg-[#111215]/60"
                              style={{ opacity: Math.max(0.25, found.velocity / 127) }}
                            />
                          )}
                          {isSelected && isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 ring-2 ring-inset ring-white/80"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Velocity & Inspector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262A33] bg-[#14161A] px-4 py-2.5 text-xs text-[#9AA2B1]">
        <div className="flex items-center gap-4">
          <span>
            Active Notes:{' '}
            <strong className="font-mono text-[#F1F3F6]">{notes.length}</strong>
          </span>
          <span className="text-[#4E5563]" aria-hidden="true">
            ·
          </span>
          <span>
            Mode:{' '}
            <strong className="text-[#D0D5DD]">
              {chordMode ? 'Scale Chord Stamp' : 'Single Note'}
            </strong>
          </span>
        </div>

        {selectedNoteObj ? (
          <div className="flex items-center gap-3">
            <label htmlFor="selected-note-velocity" className="font-mono text-[#D0D5DD]">
              {midiNoteToName(selectedNoteObj.note)} Step {selectedNoteObj.step + 1} Velocity
            </label>
            <input
              id="selected-note-velocity"
              type="range"
              min={1}
              max={127}
              value={selectedNoteObj.velocity}
              onChange={(e) =>
                onUpdateVelocity(
                  selectedNoteObj.note,
                  selectedNoteObj.step,
                  Number(e.target.value)
                )
              }
              className="studio-slider w-28"
            />
            <span className="w-8 text-right font-mono text-amber-400">
              {selectedNoteObj.velocity}
            </span>
          </div>
        ) : (
          <span className="text-[#6D7584]">
            Click any grid cell to place or remove notes; click a note to adjust velocity.
          </span>
        )}
      </div>
    </section>
  );
}
