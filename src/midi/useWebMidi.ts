import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface MidiPortInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export type WebMidiStatus = 'idle' | 'requesting' | 'connected' | 'unsupported' | 'denied';

interface UseWebMidiOptions {
  onMidiMessage: (data: Uint8Array, sourceName: string) => void;
}

export function useWebMidi({ onMidiMessage }: UseWebMidiOptions) {
  const supported =
    typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const [status, setStatus] = useState<WebMidiStatus>(supported ? 'idle' : 'unsupported');
  const [inputs, setInputs] = useState<MidiPortInfo[]>([]);
  const [outputs, setOutputs] = useState<MidiPortInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('all');
  const [selectedOutputId, setSelectedOutputId] = useState<string>('none');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const onMessageRef = useRef(onMidiMessage);
  onMessageRef.current = onMidiMessage;

  const refreshPorts = useCallback((access: MIDIAccess) => {
    const nextInputs: MidiPortInfo[] = [];
    access.inputs.forEach((input) => {
      nextInputs.push({
        id: input.id,
        name: input.name || 'MIDI Input',
        manufacturer: input.manufacturer || 'Generic',
        state: input.state,
      });
    });

    const nextOutputs: MidiPortInfo[] = [];
    access.outputs.forEach((output) => {
      nextOutputs.push({
        id: output.id,
        name: output.name || 'MIDI Output',
        manufacturer: output.manufacturer || 'Generic',
        state: output.state,
      });
    });

    setInputs(nextInputs);
    setOutputs(nextOutputs);
  }, []);

  const attachInputListeners = useCallback(
    (access: MIDIAccess, targetInputId: string) => {
      access.inputs.forEach((input) => {
        if (targetInputId === 'all' || input.id === targetInputId) {
          input.onmidimessage = (event: MIDIMessageEvent) => {
            if (event.data) {
              onMessageRef.current(event.data, input.name || 'External MIDI');
            }
          };
        } else {
          input.onmidimessage = null;
        }
      });
    },
    []
  );

  const connect = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      setErrorMessage('Web MIDI API is not available in this browser. Use Chromium or Edge for hardware MIDI.');
      return;
    }
    setStatus('requesting');
    setErrorMessage(null);
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      midiAccessRef.current = access;
      setStatus('connected');
      refreshPorts(access);
      attachInputListeners(access, selectedInputId);

      access.onstatechange = () => {
        refreshPorts(access);
        attachInputListeners(access, selectedInputId);
      };
    } catch (err) {
      setStatus('denied');
      setErrorMessage(
        err instanceof Error ? err.message : 'Permission to access MIDI devices was declined.'
      );
    }
  }, [attachInputListeners, refreshPorts, selectedInputId, supported]);

  useEffect(() => {
    if (midiAccessRef.current) {
      attachInputListeners(midiAccessRef.current, selectedInputId);
    }
  }, [attachInputListeners, selectedInputId]);

  const sendMidiMessage = useCallback(
    (bytes: number[]) => {
      const access = midiAccessRef.current;
      if (!access || selectedOutputId === 'none') return;
      const out = access.outputs.get(selectedOutputId);
      if (out) {
        try {
          out.send(bytes);
        } catch {
          // Ignore transient hardware port disconnect errors
        }
      }
    },
    [selectedOutputId]
  );

  return useMemo(
    () => ({
      supported,
      status,
      inputs,
      outputs,
      selectedInputId,
      selectedOutputId,
      setSelectedInputId,
      setSelectedOutputId,
      errorMessage,
      connect,
      sendMidiMessage,
    }),
    [
      connect,
      errorMessage,
      inputs,
      outputs,
      selectedInputId,
      selectedOutputId,
      sendMidiMessage,
      status,
      supported,
    ]
  );
}
