import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { synthEngine } from './audio/synthEngine';
import { LibraryView } from './components/LibraryView';
import { MidiMonitorView } from './components/MidiMonitorView';
import { PianoKeyboard } from './components/PianoKeyboard';
import { PianoRoll } from './components/PianoRoll';
import { SynthRackView } from './components/SynthRackView';
import { StudioTab, TopBar } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import {
  FACTORY_PATTERNS,
  MidiPacketLog,
  SYNTH_PRESETS,
  SavedPattern,
  SynthParams,
  parseRawMidiMessage,
  resizePatternSteps,
  setSequencerNoteVelocity,
  toggleSequencerNote,
  transposePatternNotes,
} from './midi/sequencer';
import { SequencerNote, decodeMidiFile, encodeMidiFile } from './midi/smf';
import { ScaleId, buildScaleChord } from './midi/theory';
import { useWebMidi } from './midi/useWebMidi';

const STORAGE_KEY_PATTERNS = 'sargam_midi_patterns_v1';

const QWERTY_TO_OFFSET: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
  p: 15,
  ';': 16,
  "'": 17,
};

function loadSavedPatterns(): SavedPattern[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PATTERNS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const initialPattern = FACTORY_PATTERNS[0];
  const initialPreset =
    SYNTH_PRESETS.find((p) => p.id === initialPattern.presetId) ?? SYNTH_PRESETS[0];

  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [notes, setNotes] = useState<SequencerNote[]>(initialPattern.notes);
  const [bpm, setBpm] = useState<number>(initialPattern.bpm);
  const [swing, setSwing] = useState<number>(0);
  const [stepCount, setStepCount] = useState<number>(initialPattern.stepCount);
  const [scaleId, setScaleId] = useState<ScaleId>(initialPattern.scaleId);
  const [rootPitchClass, setRootPitchClass] = useState<number>(initialPattern.rootPitchClass);
  const [baseOctave, setBaseOctave] = useState<number>(3);
  const [chordMode, setChordMode] = useState<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(true);
  const [metronomeEnabled, setMetronomeEnabled] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [sustain, setSustain] = useState<boolean>(false);

  const [synthParams, setSynthParams] = useState<SynthParams>({
    presetId: initialPreset.id,
    ...initialPreset.params,
    masterVolume: 0.78,
  });

  const [activeNotes, setActiveNotes] = useState<Set<number>>(() => new Set());
  const [midiLogs, setMidiLogs] = useState<MidiPacketLog[]>([]);
  const [savedPatterns, setSavedPatterns] = useState<SavedPattern[]>(() => loadSavedPatterns());
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Refs for real-time scheduler accuracy
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const stepCountRef = useRef(stepCount);
  stepCountRef.current = stepCount;
  const loopRef = useRef(loopEnabled);
  loopRef.current = loopEnabled;
  const metronomeRef = useRef(metronomeEnabled);
  metronomeRef.current = metronomeEnabled;
  const currentStepRef = useRef<number>(0);
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  const pushMidiLog = useCallback((entry: MidiPacketLog | null) => {
    if (!entry) return;
    setMidiLogs((prev) => [entry, ...prev].slice(0, 140));
  }, []);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Sync synth engine params
  useEffect(() => {
    synthEngine.updateParams(synthParams);
  }, [synthParams]);

  // Persist saved patterns to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PATTERNS, JSON.stringify(savedPatterns));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedPatterns]);

  // External Web MIDI message handler
  const handleExternalMidiMessage = useCallback(
    (data: Uint8Array, sourceName: string) => {
      const parsed = parseRawMidiMessage(data, sourceName, 'IN');
      pushMidiLog(parsed);

      if (data.length < 2) return;
      const status = data[0];
      const msgType = status & 0xf0;
      const d1 = data[1];
      const d2 = data[2] ?? 0;

      if (msgType === 0x90 && d2 > 0) {
        synthEngine.noteOn(d1, d2);
        setActiveNotes((prev) => {
          const next = new Set(prev);
          next.add(d1);
          return next;
        });
        if (isRecordingRef.current) {
          const targetStep = currentStepRef.current % stepCountRef.current;
          setNotes((prev) => {
            const exists = prev.some((n) => n.note === d1 && n.step === targetStep);
            return exists ? prev : [...prev, { note: d1, step: targetStep, velocity: d2, lengthSteps: 1 }];
          });
        }
      } else if (msgType === 0x80 || (msgType === 0x90 && d2 === 0)) {
        synthEngine.noteOff(d1);
        setActiveNotes((prev) => {
          const next = new Set(prev);
          next.delete(d1);
          return next;
        });
      } else if (msgType === 0xb0) {
        if (d1 === 64) {
          const down = d2 >= 64;
          setSustain(down);
          synthEngine.setSustain(down);
        } else if (d1 === 74) {
          const cutoff = Math.round(200 + (d2 / 127) * 10000);
          setSynthParams((prev) => ({ ...prev, presetId: 'custom', filterCutoff: cutoff }));
        } else if (d1 === 7) {
          setSynthParams((prev) => ({ ...prev, masterVolume: d2 / 127 }));
        }
      }
    },
    [pushMidiLog]
  );

  const webMidi = useWebMidi({ onMidiMessage: handleExternalMidiMessage });
  const sendMidiRef = useRef(webMidi.sendMidiMessage);
  sendMidiRef.current = webMidi.sendMidiMessage;

  // Live Keyboard / Mouse Note On & Off
  const handleNoteOn = useCallback(
    (note: number, velocity = 104, source = 'Virtual Keyboard') => {
      synthEngine.noteOn(note, velocity);
      setActiveNotes((prev) => {
        const next = new Set(prev);
        next.add(note);
        return next;
      });
      const bytes = [0x90, note, velocity];
      webMidi.sendMidiMessage(bytes);
      pushMidiLog(parseRawMidiMessage(bytes, source, 'INT'));

      if (isRecordingRef.current) {
        const targetStep = currentStepRef.current % stepCountRef.current;
        setNotes((prev) => {
          const exists = prev.some((n) => n.note === note && n.step === targetStep);
          return exists ? prev : [...prev, { note, step: targetStep, velocity, lengthSteps: 1 }];
        });
      }
    },
    [pushMidiLog, webMidi]
  );

  const handleNoteOff = useCallback(
    (note: number, source = 'Virtual Keyboard') => {
      synthEngine.noteOff(note);
      setActiveNotes((prev) => {
        const next = new Set(prev);
        next.delete(note);
        return next;
      });
      const bytes = [0x80, note, 0];
      webMidi.sendMidiMessage(bytes);
      pushMidiLog(parseRawMidiMessage(bytes, source, 'INT'));
    },
    [pushMidiLog, webMidi]
  );

  // QWERTY Computer Keyboard Playback
  useEffect(() => {
    const heldKeys = new Map<string, number>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
        return;
      }
      if (key === 'z') {
        setBaseOctave((o) => Math.max(1, o - 1));
        return;
      }
      if (key === 'x') {
        setBaseOctave((o) => Math.min(6, o + 1));
        return;
      }

      const offset = QWERTY_TO_OFFSET[key];
      if (offset !== undefined) {
        const midiNote = (baseOctave + 1) * 12 + offset;
        if (midiNote <= 127 && !heldKeys.has(key)) {
          heldKeys.set(key, midiNote);
          handleNoteOn(midiNote, 102, 'QWERTY Keys');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const midiNote = heldKeys.get(key);
      if (midiNote !== undefined) {
        heldKeys.delete(key);
        handleNoteOff(midiNote, 'QWERTY Keys');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [baseOctave, handleNoteOff, handleNoteOn]);

  // Step Sequencer Playback Scheduler
  useEffect(() => {
    if (!isPlaying) return;
    synthEngine.ensureContext();

    let timerId: number | null = null;
    let cancelled = false;

    const tickStep = () => {
      if (cancelled) return;
      const step = currentStepRef.current;
      setCurrentStep(step);

      const baseStepMs = (60 / bpmRef.current / 4) * 1000;
      const stepSec = baseStepMs / 1000;

      if (metronomeRef.current && step % 4 === 0) {
        synthEngine.playMetronomeClick(step === 0);
      }

      const stepNotes = notesRef.current.filter((n) => n.step === step);
      if (stepNotes.length > 0) {
        const litNotes: number[] = [];
        for (const item of stepNotes) {
          const duration = Math.max(0.08, stepSec * (item.lengthSteps || 1) * 0.92);
          synthEngine.triggerNote(item.note, item.velocity, duration);
          sendMidiRef.current([0x90, item.note, item.velocity]);
          litNotes.push(item.note);

          window.setTimeout(() => {
            sendMidiRef.current([0x80, item.note, 0]);
          }, duration * 1000);
        }

        setActiveNotes((prev) => {
          const next = new Set(prev);
          for (const n of litNotes) next.add(n);
          return next;
        });

        window.setTimeout(() => {
          setActiveNotes((prev) => {
            const next = new Set(prev);
            for (const n of litNotes) next.delete(n);
            return next;
          });
        }, Math.min(260, baseStepMs * 0.85));
      }

      const nextStep = step + 1;
      if (nextStep >= stepCountRef.current) {
        if (!loopRef.current) {
          setIsPlaying(false);
          setCurrentStep(null);
          currentStepRef.current = 0;
          return;
        }
        currentStepRef.current = 0;
      } else {
        currentStepRef.current = nextStep;
      }

      // Swing shifts even->odd interval longer and odd->even interval shorter
      const swingFactor = swingRef.current / 100;
      const delayMs =
        step % 2 === 0
          ? baseStepMs * (1 + swingFactor * 0.5)
          : baseStepMs * (1 - swingFactor * 0.5);

      timerId = window.setTimeout(tickStep, Math.max(35, delayMs));
    };

    tickStep();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isPlaying]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setIsRecording(false);
    setCurrentStep(null);
    currentStepRef.current = 0;
    synthEngine.allNotesOff();
    setActiveNotes(new Set());
  }, []);

  const handleTogglePlay = useCallback(() => {
    synthEngine.ensureContext();
    setIsPlaying((prev) => !prev);
  }, []);

  const handleSelectPreset = useCallback((presetId: string) => {
    const found = SYNTH_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSynthParams((prev) => ({
      ...prev,
      presetId: found.id,
      ...found.params,
    }));
  }, []);

  const handleToggleStepNote = useCallback(
    (note: number, step: number) => {
      synthEngine.ensureContext();
      if (chordMode) {
        const chordNotes = buildScaleChord(note, rootPitchClass, scaleId, 3);
        const alreadyHasRoot = notes.some((n) => n.note === chordNotes[0] && n.step === step);
        if (alreadyHasRoot) {
          setNotes((prev) =>
            prev.filter((n) => !(n.step === step && chordNotes.includes(n.note)))
          );
        } else {
          setNotes((prev) => {
            let next = [...prev];
            for (const cn of chordNotes) {
              if (!next.some((n) => n.note === cn && n.step === step)) {
                next.push({ note: cn, step, velocity: 96, lengthSteps: 1 });
              }
              synthEngine.triggerNote(cn, 92, 0.22);
            }
            return next;
          });
        }
        return;
      }

      const willAdd = !notes.some((n) => n.note === note && n.step === step);
      setNotes((prev) => toggleSequencerNote(prev, note, step, 100));
      if (willAdd) {
        synthEngine.triggerNote(note, 100, 0.2);
      }
    },
    [chordMode, notes, rootPitchClass, scaleId]
  );

  const handleExportMidi = useCallback(() => {
    const bytes = encodeMidiFile({
      name: 'Sargam MIDI Pattern',
      bpm,
      stepCount,
      notes,
    });
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sargam-midi-${bpm}bpm.mid`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showNotice(`Exported sargam-midi-${bpm}bpm.mid (${notes.length} notes)`);
  }, [bpm, notes, showNotice, stepCount]);

  const handleImportMidiFile = useCallback(async (file: File) => {
    const buf = await file.arrayBuffer();
    const decoded = decodeMidiFile(new Uint8Array(buf));
    setNotes(decoded.notes);
    setBpm(decoded.bpm);
    setStepCount(decoded.stepCount);
    currentStepRef.current = 0;
  }, []);

  const handleSaveCurrentPattern = useCallback(
    (name: string) => {
      const nextPattern: SavedPattern = {
        id: `user_${Date.now()}`,
        name,
        bpm,
        stepCount,
        scaleId,
        rootPitchClass,
        presetId: synthParams.presetId,
        notes: notes.map((n) => ({ ...n })),
        updatedAt: new Date().toISOString(),
      };
      setSavedPatterns((prev) => [nextPattern, ...prev]);
      showNotice(`Saved "${name}" to browser library`);
    },
    [bpm, notes, rootPitchClass, scaleId, showNotice, stepCount, synthParams.presetId]
  );

  const handleLoadPattern = useCallback(
    (pat: SavedPattern) => {
      setNotes(pat.notes.map((n) => ({ ...n })));
      setBpm(pat.bpm);
      setStepCount(pat.stepCount);
      setScaleId(pat.scaleId);
      setRootPitchClass(pat.rootPitchClass);
      if (pat.presetId && pat.presetId !== 'custom') {
        handleSelectPreset(pat.presetId);
      }
      currentStepRef.current = 0;
      setActiveTab('studio');
      showNotice(`Loaded "${pat.name}"`);
    },
    [handleSelectPreset, showNotice]
  );

  const handleDeletePattern = useCallback((id: string) => {
    setSavedPatterns((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleSendTestNote = useCallback(() => {
    handleNoteOn(60, 108, 'Monitor Test');
    window.setTimeout(() => {
      handleNoteOff(60, 'Monitor Test');
    }, 280);
  }, [handleNoteOff, handleNoteOn]);

  const handleAuditionChord = useCallback(() => {
    const baseMidi = (baseOctave + 1) * 12 + rootPitchClass;
    const chord = buildScaleChord(baseMidi, rootPitchClass, scaleId, 3);
    for (const n of chord) {
      synthEngine.triggerNote(n, 96, 0.65);
    }
  }, [baseOctave, rootPitchClass, scaleId]);

  const presetName = useMemo(() => {
    return SYNTH_PRESETS.find((p) => p.id === synthParams.presetId)?.name ?? 'Custom Patch';
  }, [synthParams.presetId]);

  return (
    <div
      data-state={isPlaying ? 'playing' : 'stopped'}
      className="min-h-screen bg-[#111215] text-[#F1F3F6] flex flex-col"
    >
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportMidi={handleExportMidi}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-3.5 sm:px-6 space-y-3">
        {statusNotice && (
          <div
            role="status"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-200"
          >
            {statusNotice}
          </div>
        )}

        {activeTab === 'studio' && (
          <>
            <TransportBar
              isPlaying={isPlaying}
              isRecording={isRecording}
              loopEnabled={loopEnabled}
              metronomeEnabled={metronomeEnabled}
              bpm={bpm}
              swing={swing}
              stepCount={stepCount}
              scaleId={scaleId}
              rootPitchClass={rootPitchClass}
              chordMode={chordMode}
              synthParams={synthParams}
              onTogglePlay={handleTogglePlay}
              onStop={handleStop}
              onToggleRecord={() => setIsRecording((r) => !r)}
              onToggleLoop={() => setLoopEnabled((l) => !l)}
              onToggleMetronome={() => setMetronomeEnabled((m) => !m)}
              onChangeBpm={setBpm}
              onChangeSwing={setSwing}
              onChangeStepCount={(nextCount) => {
                setStepCount(nextCount);
                setNotes((prev) => resizePatternSteps(prev, nextCount));
              }}
              onChangeScale={setScaleId}
              onChangeRoot={setRootPitchClass}
              onToggleChordMode={() => setChordMode((c) => !c)}
              onSelectPreset={handleSelectPreset}
              onChangeMasterVolume={(vol) =>
                setSynthParams((prev) => ({ ...prev, masterVolume: vol }))
              }
              onClearPattern={() => {
                setNotes([]);
                showNotice('Cleared sequencer grid');
              }}
            />

            {/* Quick Pattern Actions Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-[#8E96A4]">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Patch: <strong className="text-[#D0D5DD]">{presetName}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  MIDI In:{' '}
                  <strong className="text-[#D0D5DD]">
                    {webMidi.status === 'connected'
                      ? `${webMidi.inputs.length} device(s)`
                      : 'Not connected'}
                  </strong>
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline">
                  QWERTY: A–K keys play notes · Z/X shift octave · Space plays/pauses
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotes((prev) => transposePatternNotes(prev, -1))}
                  className="rounded border border-[#262A33] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#9AA2B1] hover:text-[#F1F3F6]"
                >
                  -1 Semi
                </button>
                <button
                  type="button"
                  onClick={() => setNotes((prev) => transposePatternNotes(prev, 1))}
                  className="rounded border border-[#262A33] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#9AA2B1] hover:text-[#F1F3F6]"
                >
                  +1 Semi
                </button>
              </div>
            </div>

            <PianoRoll
              notes={notes}
              stepCount={stepCount}
              currentStep={currentStep}
              baseOctave={baseOctave}
              scaleId={scaleId}
              rootPitchClass={rootPitchClass}
              activeNotes={activeNotes}
              chordMode={chordMode}
              onToggleStepNote={handleToggleStepNote}
              onAuditionNote={(note) => handleNoteOn(note, 100, 'Pitch Rail')}
              onReleaseAudition={(note) => handleNoteOff(note, 'Pitch Rail')}
              onUpdateVelocity={(note, step, vel) =>
                setNotes((prev) => setSequencerNoteVelocity(prev, note, step, vel))
              }
            />

            <PianoKeyboard
              baseOctave={baseOctave}
              activeNotes={activeNotes}
              sustain={sustain}
              onChangeOctave={(delta) =>
                setBaseOctave((o) => Math.max(1, Math.min(6, o + delta)))
              }
              onToggleSustain={() => {
                setSustain((prev) => {
                  const next = !prev;
                  synthEngine.setSustain(next);
                  return next;
                });
              }}
              onNoteOn={(note) => handleNoteOn(note, 104, 'Piano Keyboard')}
              onNoteOff={(note) => handleNoteOff(note, 'Piano Keyboard')}
            />
          </>
        )}

        {activeTab === 'synth' && (
          <SynthRackView
            params={synthParams}
            onUpdateParams={setSynthParams}
            onSelectPreset={handleSelectPreset}
            onAuditionChord={handleAuditionChord}
          />
        )}

        {activeTab === 'monitor' && (
          <MidiMonitorView
            supported={webMidi.supported}
            status={webMidi.status}
            errorMessage={webMidi.errorMessage}
            inputs={webMidi.inputs}
            outputs={webMidi.outputs}
            selectedInputId={webMidi.selectedInputId}
            selectedOutputId={webMidi.selectedOutputId}
            logs={midiLogs}
            onConnectMidi={webMidi.connect}
            onSelectInput={webMidi.setSelectedInputId}
            onSelectOutput={webMidi.setSelectedOutputId}
            onClearLogs={() => setMidiLogs([])}
            onSendTestNote={handleSendTestNote}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            savedPatterns={savedPatterns}
            factoryPatterns={FACTORY_PATTERNS}
            currentNoteCount={notes.length}
            onSaveCurrentPattern={handleSaveCurrentPattern}
            onLoadPattern={handleLoadPattern}
            onDeletePattern={handleDeletePattern}
            onImportMidiFile={handleImportMidiFile}
            onExportMidi={handleExportMidi}
          />
        )}
      </main>
    </div>
  );
}
