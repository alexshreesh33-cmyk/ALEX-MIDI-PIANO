import { Cable, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MidiPacketLog } from '../midi/sequencer';
import { MidiPortInfo, WebMidiStatus } from '../midi/useWebMidi';

interface MidiMonitorViewProps {
  supported: boolean;
  status: WebMidiStatus;
  errorMessage: string | null;
  inputs: MidiPortInfo[];
  outputs: MidiPortInfo[];
  selectedInputId: string;
  selectedOutputId: string;
  logs: MidiPacketLog[];
  onConnectMidi: () => void;
  onSelectInput: (id: string) => void;
  onSelectOutput: (id: string) => void;
  onClearLogs: () => void;
  onSendTestNote: () => void;
}

type LogFilter = 'all' | 'Note On' | 'Note Off' | 'Control Change';

export function MidiMonitorView({
  supported,
  status,
  errorMessage,
  inputs,
  outputs,
  selectedInputId,
  selectedOutputId,
  logs,
  onConnectMidi,
  onSelectInput,
  onSelectOutput,
  onClearLogs,
  onSendTestNote,
}: MidiMonitorViewProps) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    return logs.filter((item) => item.type === filter);
  }, [filter, logs]);

  return (
    <div className="space-y-6">
      {/* Hardware Web MIDI Connection Panel */}
      <section className="rounded-xl border border-[#262A33] bg-[#16181D] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-semibold text-[#F1F3F6]">
              Hardware MIDI I/O &amp; Packet Inspector
            </h1>
            <p className="text-xs text-[#8E96A4]">
              Connect USB or Bluetooth MIDI controllers via Web MIDI API and inspect real-time Note and CC bytes.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSendTestNote}
              className="rounded-lg border border-[#2A2E37] bg-[#1D2027] px-3.5 py-2 text-xs font-medium text-[#D0D5DD] hover:bg-[#262B35] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              Send Test C4 Note
            </button>
            <button
              type="button"
              onClick={onConnectMidi}
              disabled={!supported || status === 'requesting'}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Cable className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {status === 'connected'
                  ? 'Rescan MIDI Devices'
                  : status === 'requesting'
                  ? 'Connecting...'
                  : 'Connect MIDI Devices'}
              </span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[#262A33] bg-[#111215] p-3.5">
            <div className="text-[11px] font-medium text-[#8E96A4]">Web MIDI Status</div>
            <div className="mt-1 text-sm font-semibold text-[#F1F3F6]">
              {status === 'connected'
                ? `Connected (${inputs.length} In / ${outputs.length} Out)`
                : status === 'unsupported'
                ? 'Browser Unsupported'
                : status === 'denied'
                ? 'Permission Denied'
                : 'Ready to Connect'}
            </div>
          </div>

          <div className="rounded-lg border border-[#262A33] bg-[#111215] p-3.5">
            <label htmlFor="midi-input-select" className="block text-[11px] font-medium text-[#8E96A4]">
              MIDI Input Port
            </label>
            <select
              id="midi-input-select"
              value={selectedInputId}
              onChange={(e) => onSelectInput(e.target.value)}
              className="mt-1.5 w-full rounded border border-[#2A2E37] bg-[#181A1F] px-2.5 py-1.5 text-xs text-[#F1F3F6] focus:border-amber-500 focus:outline-none"
            >
              <option value="all">All Connected Inputs ({inputs.length})</option>
              {inputs.map((inp) => (
                <option key={inp.id} value={inp.id}>
                  {inp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg border border-[#262A33] bg-[#111215] p-3.5">
            <label htmlFor="midi-output-select" className="block text-[11px] font-medium text-[#8E96A4]">
              MIDI Output Port
            </label>
            <select
              id="midi-output-select"
              value={selectedOutputId}
              onChange={(e) => onSelectOutput(e.target.value)}
              className="mt-1.5 w-full rounded border border-[#2A2E37] bg-[#181A1F] px-2.5 py-1.5 text-xs text-[#F1F3F6] focus:border-amber-500 focus:outline-none"
            >
              <option value="none">Internal Synth Only</option>
              {outputs.map((out) => (
                <option key={out.id} value={out.id}>
                  {out.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Live Packet Log Table */}
      <section className="rounded-xl border border-[#262A33] bg-[#16181D] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262A33] px-5 py-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#262A33] bg-[#111215] p-1">
            {(['all', 'Note On', 'Note Off', 'Control Change'] as LogFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                aria-pressed={filter === tab}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab
                    ? 'bg-[#252A34] text-[#F1F3F6]'
                    : 'text-[#8E96A4] hover:text-[#D0D5DD]'
                }`}
              >
                {tab === 'all' ? 'All Events' : tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#8E96A4]">
              {filteredLogs.length} events
            </span>
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E37] bg-[#1D2027] px-3 py-1.5 text-xs font-medium text-[#9AA2B1] hover:text-[#F1F3F6]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#D0D5DD]">No MIDI messages recorded yet</p>
            <p className="mt-1 text-xs text-[#8E96A4]">
              Play the on-screen keyboard, start the sequencer, or press Send Test C4 Note to inspect live MIDI bytes.
            </p>
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[#1B1E25] text-[#8E96A4]">
                <tr className="border-b border-[#262A33]">
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Dir</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 font-medium">Ch</th>
                  <th className="px-4 py-2.5 font-medium">Message</th>
                  <th className="px-4 py-2.5 font-medium">Note / CC</th>
                  <th className="px-4 py-2.5 font-medium">Raw Hex</th>
                  <th className="px-4 py-2.5 text-right font-medium">Velocity / Val</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20242C] font-mono">
                {filteredLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#1C1F26]">
                    <td className="px-4 py-2 text-[#8E96A4]">{row.timeLabel}</td>
                    <td className="px-4 py-2">
                      <span
                        className={
                          row.direction === 'IN'
                            ? 'text-emerald-400'
                            : row.direction === 'OUT'
                            ? 'text-amber-400'
                            : 'text-[#9AA2B1]'
                        }
                      >
                        {row.direction}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-sans text-[#D0D5DD]">{row.source}</td>
                    <td className="px-4 py-2 text-[#9AA2B1]">{row.channel}</td>
                    <td className="px-4 py-2 font-sans text-[#F1F3F6]">{row.type}</td>
                    <td className="px-4 py-2 text-amber-300">{row.detail}</td>
                    <td className="px-4 py-2 text-[#8E96A4]">{row.rawHex}</td>
                    <td className="px-4 py-2 text-right text-[#D0D5DD]">{row.velocityOrValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
