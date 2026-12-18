import { Circle, Play, Repeat, Square, Timer, Trash2, Volume2 } from 'lucide-react';
import { SYNTH_PRESETS, SynthParams } from '../midi/sequencer';
import { NOTE_NAMES, SCALES, ScaleId } from '../midi/theory';
import { Oscilloscope } from './Oscilloscope';

interface TransportBarProps {
  isPlaying: boolean;
  isRecording: boolean;
  loopEnabled: boolean;
  metronomeEnabled: boolean;
  bpm: number;
  swing: number;
  stepCount: number;
  scaleId: ScaleId;
  rootPitchClass: number;
  chordMode: boolean;
  synthParams: SynthParams;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleRecord: () => void;
  onToggleLoop: () => void;
  onToggleMetronome: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeSwing: (swing: number) => void;
  onChangeStepCount: (count: number) => void;
  onChangeScale: (scaleId: ScaleId) => void;
  onChangeRoot: (pc: number) => void;
  onToggleChordMode: () => void;
  onSelectPreset: (presetId: string) => void;
  onChangeMasterVolume: (vol: number) => void;
  onClearPattern: () => void;
}

export function TransportBar({
  isPlaying,
  isRecording,
  loopEnabled,
  metronomeEnabled,
  bpm,
  swing,
  stepCount,
  scaleId,
  rootPitchClass,
  chordMode,
  synthParams,
  onTogglePlay,
  onStop,
  onToggleRecord,
  onToggleLoop,
  onToggleMetronome,
  onChangeBpm,
  onChangeSwing,
  onChangeStepCount,
  onChangeScale,
  onChangeRoot,
  onToggleChordMode,
  onSelectPreset,
  onChangeMasterVolume,
  onClearPattern,
}: TransportBarProps) {
  return (
    <section
      aria-label="Transport and studio parameters"
      className="rounded-xl border border-[#262A33] bg-[#16181D] p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Core Transport Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-pressed={isPlaying}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isPlaying
                ? 'bg-emerald-500 text-[#0B120E] hover:bg-emerald-400'
                : 'bg-[#252A34] text-[#F1F3F6] hover:bg-[#313744]'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label="Stop playback"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2E37] bg-[#1D2027] px-3 py-2 text-xs font-medium text-[#D0D5DD] hover:bg-[#262B35] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </button>

          <button
            type="button"
            onClick={onToggleRecord}
            aria-pressed={isRecording}
            aria-label="Record live MIDI input"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
              isRecording
                ? 'border-red-500/60 bg-red-500/20 text-red-300'
                : 'border-[#2A2E37] bg-[#1D2027] text-[#D0D5DD] hover:bg-[#262B35]'
            }`}
          >
            <Circle
              className={`h-3 w-3 ${isRecording ? 'fill-red-500 text-red-500' : 'fill-current'}`}
              aria-hidden="true"
            />
            <span>{isRecording ? 'Recording' : 'Record'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            aria-pressed={loopEnabled}
            aria-label="Toggle loop playback"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              loopEnabled
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-[#2A2E37] bg-[#1D2027] text-[#8E96A4] hover:text-[#D0D5DD]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Loop</span>
          </button>

          <button
            type="button"
            onClick={onToggleMetronome}
            aria-pressed={metronomeEnabled}
            aria-label="Toggle metronome click"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              metronomeEnabled
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-[#2A2E37] bg-[#1D2027] text-[#8E96A4] hover:text-[#D0D5DD]'
            }`}
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Click</span>
          </button>
        </div>

        {/* Center: Tempo, Swing & Steps */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#2A2E37] bg-[#111215] px-2.5 py-1.5">
            <label htmlFor="bpm-input" className="text-[11px] font-medium text-[#8E96A4]">
              BPM
            </label>
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(40, bpm - 1))}
              aria-label="Decrease BPM"
              className="px-1.5 font-mono text-xs text-[#9AA2B1] hover:text-white"
            >
              -
            </button>
            <input
              id="bpm-input"
              type="number"
              min={40}
              max={220}
              value={bpm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) onChangeBpm(Math.max(40, Math.min(220, v)));
              }}
              className="w-12 bg-transparent text-center font-mono text-sm font-semibold text-amber-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(220, bpm + 1))}
              aria-label="Increase BPM"
              className="px-1.5 font-mono text-xs text-[#9AA2B1] hover:text-white"
            >
              +
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="swing-slider" className="text-[11px] font-medium text-[#8E96A4]">
              Swing
            </label>
            <input
              id="swing-slider"
              type="range"
              min={0}
              max={55}
              value={swing}
              onChange={(e) => onChangeSwing(Number(e.target.value))}
              className="studio-slider w-20"
            />
            <span className="w-8 font-mono text-xs text-[#D0D5DD]">{swing}%</span>
          </div>

          <div
            role="group"
            aria-label="Pattern length"
            className="flex items-center rounded-lg border border-[#2A2E37] bg-[#111215] p-0.5"
          >
            {[16, 32].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onChangeStepCount(count)}
                aria-pressed={stepCount === count}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  stepCount === count
                    ? 'bg-[#252A34] text-[#F1F3F6]'
                    : 'text-[#8E96A4] hover:text-[#D0D5DD]'
                }`}
              >
                {count} Steps
              </button>
            ))}
          </div>
        </div>

        {/* Right: Master Volume & Oscilloscope */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[#8E96A4]" aria-hidden="true" />
            <input
              type="range"
              min={0}
              max={100}
              aria-label="Master volume"
              value={Math.round(synthParams.masterVolume * 100)}
              onChange={(e) => onChangeMasterVolume(Number(e.target.value) / 100)}
              className="studio-slider w-20"
            />
          </div>
          <Oscilloscope />
        </div>
      </div>

      {/* Secondary Studio Parameter Row: Voice, Scale, Root, Chord Mode, Clear */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#232730] pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="preset-select" className="text-xs font-medium text-[#8E96A4]">
              Voice
            </label>
            <select
              id="preset-select"
              value={synthParams.presetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="rounded-md border border-[#2A2E37] bg-[#111215] px-2.5 py-1.5 text-xs font-medium text-[#F1F3F6] focus:border-amber-500 focus:outline-none"
            >
              {SYNTH_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              {synthParams.presetId === 'custom' && (
                <option value="custom">Custom Patch</option>
              )}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="root-select" className="text-xs font-medium text-[#8E96A4]">
              Root
            </label>
            <select
              id="root-select"
              value={rootPitchClass}
              onChange={(e) => onChangeRoot(Number(e.target.value))}
              className="rounded-md border border-[#2A2E37] bg-[#111215] px-2.5 py-1.5 font-mono text-xs text-[#F1F3F6] focus:border-amber-500 focus:outline-none"
            >
              {NOTE_NAMES.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="scale-select" className="text-xs font-medium text-[#8E96A4]">
              Scale
            </label>
            <select
              id="scale-select"
              value={scaleId}
              onChange={(e) => onChangeScale(e.target.value as ScaleId)}
              className="rounded-md border border-[#2A2E37] bg-[#111215] px-2.5 py-1.5 text-xs text-[#F1F3F6] focus:border-amber-500 focus:outline-none"
            >
              {Object.values(SCALES).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleChordMode}
            aria-pressed={chordMode}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              chordMode
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-[#2A2E37] bg-[#1D2027] text-[#9AA2B1] hover:text-[#F1F3F6]'
            }`}
          >
            Chord Stamp {chordMode ? 'On' : 'Off'}
          </button>
        </div>

        <button
          type="button"
          onClick={onClearPattern}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E37] bg-[#1D2027] px-3 py-1.5 text-xs font-medium text-[#9AA2B1] transition-colors hover:border-red-500/40 hover:text-red-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Grid</span>
        </button>
      </div>
    </section>
  );
}
