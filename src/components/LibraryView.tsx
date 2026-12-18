import { FolderOpen, Save, Trash2, Upload } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import { SavedPattern } from '../midi/sequencer';
import { NOTE_NAMES, SCALES } from '../midi/theory';

interface LibraryViewProps {
  savedPatterns: SavedPattern[];
  factoryPatterns: SavedPattern[];
  currentNoteCount: number;
  onSaveCurrentPattern: (name: string) => void;
  onLoadPattern: (pattern: SavedPattern) => void;
  onDeletePattern: (id: string) => void;
  onImportMidiFile: (file: File) => Promise<void>;
  onExportMidi: () => void;
}

export function LibraryView({
  savedPatterns,
  factoryPatterns,
  currentNoteCount,
  onSaveCurrentPattern,
  onLoadPattern,
  onDeletePattern,
  onImportMidiFile,
  onExportMidi,
}: LibraryViewProps) {
  const [patternName, setPatternName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = patternName.trim();
    if (!trimmed) {
      setFormError('Please enter a name for this pattern before saving.');
      return;
    }
    setFormError(null);
    onSaveCurrentPattern(trimmed);
    setPatternName('');
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportMidiFile(file);
      setImportFeedback({
        type: 'success',
        message: `Imported "${file.name}" into the Piano Roll sequencer.`,
      });
    } catch (err) {
      setImportFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to parse the selected MIDI file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Save Current Pattern & Import/Export .mid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5">
          <h1 className="font-display text-lg font-semibold text-[#F1F3F6]">
            Save Pattern to Browser Library
          </h1>
          <p className="mt-1 text-xs text-[#8E96A4]">
            Store your current {currentNoteCount}-note arrangement, tempo, scale, and voice preset locally.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="pattern-name-input" className="sr-only">
                Pattern name
              </label>
              <input
                id="pattern-name-input"
                type="text"
                placeholder="e.g. Kathmandu Sunset Arp"
                value={patternName}
                onChange={(e) => {
                  setPatternName(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="flex-1 rounded-lg border border-[#2A2E37] bg-[#111215] px-3.5 py-2 text-sm text-[#F1F3F6] placeholder-[#6D7584] focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Pattern</span>
              </button>
            </div>
            {formError && (
              <p role="alert" className="text-xs text-red-400">
                {formError}
              </p>
            )}
          </form>
        </section>

        <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5">
          <h2 className="font-display text-lg font-semibold text-[#F1F3F6]">
            Standard MIDI File (.mid) I/O
          </h2>
          <p className="mt-1 text-xs text-[#8E96A4]">
            Import any standard `.mid` file into the sequencer or download your arrangement for Ableton, Logic, or FL Studio.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2A2E37] bg-[#1D2027] px-4 py-2 text-xs font-medium text-[#F1F3F6] hover:bg-[#262B35] whitespace-nowrap shrink-0">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import .mid File</span>
              <input
                type="file"
                accept=".mid,.midi,audio/midi,audio/x-midi"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={onExportMidi}
              className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              Download Current .mid
            </button>
          </div>

          {importFeedback && (
            <p
              role="status"
              className={`mt-3 text-xs ${
                importFeedback.type === 'success' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {importFeedback.message}
            </p>
          )}
        </section>
      </div>

      {/* User Saved Patterns */}
      <section className="rounded-xl border border-[#262A33] bg-[#16181D] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#262A33] px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F6]">
            Your Saved Patterns ({savedPatterns.length})
          </h2>
        </div>

        {savedPatterns.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-[#D0D5DD]">No custom patterns saved yet</p>
            <p className="mt-1 text-xs text-[#8E96A4]">
              Use the form above to save your current sequencer groove for future sessions.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#20242C]">
            {savedPatterns.map((pat) => (
              <li
                key={pat.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#1B1E25]"
              >
                <div>
                  <div className="text-sm font-semibold text-[#F1F3F6]">{pat.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#8E96A4]">
                    <span className="font-mono">{pat.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{pat.stepCount} Steps</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {NOTE_NAMES[pat.rootPitchClass]} {SCALES[pat.scaleId]?.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{pat.notes.length} notes</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadPattern(pat)}
                    aria-label={`Load ${pat.name}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#252A34] px-3 py-1.5 text-xs font-medium text-[#F1F3F6] hover:bg-[#313744]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePattern(pat.id)}
                    aria-label={`Delete ${pat.name}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E37] bg-[#1D2027] px-2.5 py-1.5 text-xs text-[#9AA2B1] hover:border-red-500/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Factory Grooves */}
      <section className="rounded-xl border border-[#262A33] bg-[#16181D] overflow-hidden">
        <div className="border-b border-[#262A33] px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F6]">
            Starter Grooves &amp; Ragas
          </h2>
        </div>

        <ul className="divide-y divide-[#20242C]">
          {factoryPatterns.map((pat) => (
            <li
              key={pat.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#1B1E25]"
            >
              <div>
                <div className="text-sm font-semibold text-[#F1F3F6]">{pat.name}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-[#8E96A4]">
                  <span className="font-mono">{pat.bpm} BPM</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {NOTE_NAMES[pat.rootPitchClass]} {SCALES[pat.scaleId]?.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{pat.notes.length} notes</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLoadPattern(pat)}
                aria-label={`Load ${pat.name}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E37] bg-[#1D2027] px-3 py-1.5 text-xs font-medium text-[#F1F3F6] hover:bg-[#262B35]"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load Groove</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
