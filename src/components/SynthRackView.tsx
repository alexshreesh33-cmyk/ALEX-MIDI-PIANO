import { SYNTH_PRESETS, SynthParams, WaveformType } from '../midi/sequencer';

interface SynthRackViewProps {
  params: SynthParams;
  onUpdateParams: (next: SynthParams) => void;
  onSelectPreset: (presetId: string) => void;
  onAuditionChord: () => void;
}

const WAVEFORMS: { value: WaveformType; label: string }[] = [
  { value: 'sine', label: 'Sine' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'sawtooth', label: 'Sawtooth' },
  { value: 'square', label: 'Square' },
];

export function SynthRackView({
  params,
  onUpdateParams,
  onSelectPreset,
  onAuditionChord,
}: SynthRackViewProps) {
  const updateField = <K extends keyof SynthParams>(key: K, value: SynthParams[K]) => {
    onUpdateParams({
      ...params,
      presetId: 'custom',
      [key]: value,
    });
  };

  // Compute SVG ADSR envelope preview path
  const attackW = Math.min(80, Math.max(8, (params.attack / 1.5) * 80));
  const decayW = Math.min(80, Math.max(12, (params.decay / 1.5) * 80));
  const sustainY = 82 - params.sustain * 64;
  const releaseW = Math.min(85, Math.max(14, (params.release / 2.5) * 85));
  const sustainEnd = 220;
  const adsrPath = `M 10 82 L ${10 + attackW} 14 L ${10 + attackW + decayW} ${sustainY} L ${sustainEnd} ${sustainY} L ${sustainEnd + releaseW} 82`;

  return (
    <div className="space-y-6">
      {/* Preset Strip */}
      <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="font-display text-lg font-semibold text-[#F1F3F6]">
              Polyphonic Synth Engine
            </h1>
            <p className="text-xs text-[#8E96A4]">
              Shape dual-oscillator voices, low-pass filter, ADSR envelope, and stereo delay in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={onAuditionChord}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            Audition Test Chord
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {SYNTH_PRESETS.map((preset) => {
            const active = params.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                aria-pressed={active}
                className={`rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  active
                    ? 'border-amber-500 bg-amber-500/12 text-[#F1F3F6]'
                    : 'border-[#262A33] bg-[#111215] text-[#9AA2B1] hover:border-[#3A404E] hover:text-[#F1F3F6]'
                }`}
              >
                <div className="text-xs font-semibold truncate">{preset.name}</div>
                <div className="mt-0.5 text-[11px] text-[#6D7584] truncate">
                  {preset.category}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Three Rack Modules */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Module 1: Oscillators */}
        <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F6]">
            01. Dual Oscillators
          </h2>

          <div>
            <span className="block text-xs text-[#8E96A4] mb-2">Primary Waveform</span>
            <div className="grid grid-cols-4 gap-1.5">
              {WAVEFORMS.map((wf) => (
                <button
                  key={wf.value}
                  type="button"
                  onClick={() => updateField('waveform', wf.value)}
                  aria-pressed={params.waveform === wf.value}
                  className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                    params.waveform === wf.value
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-[#2A2E37] bg-[#111215] text-[#8E96A4] hover:text-[#F1F3F6]'
                  }`}
                >
                  {wf.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-[#8E96A4] mb-2">Sub Oscillator</span>
            <div className="grid grid-cols-4 gap-1.5">
              {WAVEFORMS.map((wf) => (
                <button
                  key={wf.value}
                  type="button"
                  onClick={() => updateField('subWaveform', wf.value)}
                  aria-pressed={params.subWaveform === wf.value}
                  className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                    params.subWaveform === wf.value
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-[#2A2E37] bg-[#111215] text-[#8E96A4] hover:text-[#F1F3F6]'
                  }`}
                >
                  {wf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sub-mix-slider" className="text-[#9AA2B1]">
                Sub Blend
              </label>
              <span className="font-mono text-amber-400">
                {Math.round(params.subMix * 100)}%
              </span>
            </div>
            <input
              id="sub-mix-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(params.subMix * 100)}
              onChange={(e) => updateField('subMix', Number(e.target.value) / 100)}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs pt-2">
              <label htmlFor="detune-slider" className="text-[#9AA2B1]">
                Stereo Detune
              </label>
              <span className="font-mono text-amber-400">{params.detuneCents} ct</span>
            </div>
            <input
              id="detune-slider"
              type="range"
              min={0}
              max={40}
              value={params.detuneCents}
              onChange={(e) => updateField('detuneCents', Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </section>

        {/* Module 2: ADSR Envelope */}
        <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F6]">
            02. Amplitude Envelope (ADSR)
          </h2>

          <div className="rounded-lg border border-[#232730] bg-[#111215] p-2">
            <svg viewBox="0 0 320 96" className="h-20 w-full" aria-label="ADSR envelope curve">
              <line x1="10" y1="82" x2="310" y2="82" stroke="#262A33" strokeWidth="1" />
              <path
                d={adsrPath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="env-attack" className="text-[#9AA2B1]">Attack</label>
              <span className="font-mono text-amber-400">{Math.round(params.attack * 1000)} ms</span>
            </div>
            <input
              id="env-attack"
              type="range"
              min={5}
              max={1500}
              value={Math.round(params.attack * 1000)}
              onChange={(e) => updateField('attack', Number(e.target.value) / 1000)}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs">
              <label htmlFor="env-decay" className="text-[#9AA2B1]">Decay</label>
              <span className="font-mono text-amber-400">{Math.round(params.decay * 1000)} ms</span>
            </div>
            <input
              id="env-decay"
              type="range"
              min={40}
              max={1500}
              value={Math.round(params.decay * 1000)}
              onChange={(e) => updateField('decay', Number(e.target.value) / 1000)}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs">
              <label htmlFor="env-sustain" className="text-[#9AA2B1]">Sustain Level</label>
              <span className="font-mono text-amber-400">{Math.round(params.sustain * 100)}%</span>
            </div>
            <input
              id="env-sustain"
              type="range"
              min={0}
              max={100}
              value={Math.round(params.sustain * 100)}
              onChange={(e) => updateField('sustain', Number(e.target.value) / 100)}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs">
              <label htmlFor="env-release" className="text-[#9AA2B1]">Release</label>
              <span className="font-mono text-amber-400">{Math.round(params.release * 1000)} ms</span>
            </div>
            <input
              id="env-release"
              type="range"
              min={40}
              max={2500}
              value={Math.round(params.release * 1000)}
              onChange={(e) => updateField('release', Number(e.target.value) / 1000)}
              className="studio-slider w-full"
            />
          </div>
        </section>

        {/* Module 3: Filter & Delay */}
        <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F6]">
            03. Filter &amp; Space Delay
          </h2>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="filter-cutoff" className="text-[#9AA2B1]">Low-Pass Cutoff</label>
              <span className="font-mono text-amber-400">{params.filterCutoff} Hz</span>
            </div>
            <input
              id="filter-cutoff"
              type="range"
              min={150}
              max={12000}
              step={50}
              value={params.filterCutoff}
              onChange={(e) => updateField('filterCutoff', Number(e.target.value))}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs pt-2">
              <label htmlFor="filter-res" className="text-[#9AA2B1]">Filter Resonance (Q)</label>
              <span className="font-mono text-amber-400">{params.filterResonance.toFixed(1)}</span>
            </div>
            <input
              id="filter-res"
              type="range"
              min={5}
              max={140}
              value={Math.round(params.filterResonance * 10)}
              onChange={(e) => updateField('filterResonance', Number(e.target.value) / 10)}
              className="studio-slider w-full"
            />

            <div className="border-t border-[#232730] pt-4 flex items-center justify-between text-xs">
              <label htmlFor="delay-mix" className="text-[#9AA2B1]">Echo Mix</label>
              <span className="font-mono text-amber-400">{Math.round(params.delayMix * 100)}%</span>
            </div>
            <input
              id="delay-mix"
              type="range"
              min={0}
              max={60}
              value={Math.round(params.delayMix * 100)}
              onChange={(e) => updateField('delayMix', Number(e.target.value) / 100)}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs pt-2">
              <label htmlFor="delay-time" className="text-[#9AA2B1]">Echo Time</label>
              <span className="font-mono text-amber-400">{Math.round(params.delayTime * 1000)} ms</span>
            </div>
            <input
              id="delay-time"
              type="range"
              min={80}
              max={600}
              step={10}
              value={Math.round(params.delayTime * 1000)}
              onChange={(e) => updateField('delayTime', Number(e.target.value) / 1000)}
              className="studio-slider w-full"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
