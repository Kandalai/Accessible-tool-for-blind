import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Square, Repeat } from 'lucide-react';
import { getPreferredVoice } from '../utils/speechVoices';
import { loadPuter } from '../utils/puter';

export default function TTSPlayer({ textToRead, label = 'text', naturalVoice = false }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [naturalAudio, setNaturalAudio] = useState(null);
  const [naturalError, setNaturalError] = useState('');
  const [useNaturalVoice, setUseNaturalVoice] = useState(naturalVoice);
  const playbackId = useRef(0);
  const audioRef = useRef(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setNaturalAudio(null);
    setIsPlaying(false);
    setIsPaused(false);
  }, [textToRead]);

  const generateNaturalAudio = async () => {
    if (!textToRead?.trim()) return;
    if (textToRead.length > 3000) {
      setNaturalError('This text is too long for natural voice. Use the built-in voice for longer text.');
      return;
    }
    setIsGenerating(true);
    setNaturalError('');
    try {
      const puter = await loadPuter();
      const audio = await puter.ai.txt2speech(textToRead, {
        provider: 'gemini',
        model: 'gemini-3.8-flash-tts',
        voice: 'Aoede',
        instructions: 'Speak like a warm, patient tutor explaining an idea to one student. Use a natural conversational rhythm, gentle variation in emphasis, and clear pauses. Avoid a formal announcer or audiobook style. Use a clear Indian English accent when supported.',
      });
      audioRef.current = audio;
      setNaturalAudio(audio);
    } catch (error) {
      setNaturalError(error.message || 'Could not create natural voice audio. Try the built-in voice instead.');
    } finally {
      setIsGenerating(false);
    }
  };

  const startFromBeginning = () => {
    if (!supported || !textToRead?.trim()) return;
    const speechSynthesis = window.speechSynthesis;
    const currentPlayback = ++playbackId.current;
    speechSynthesis.cancel();
    const newUtterance = new SpeechSynthesisUtterance(textToRead);
    try {
      const settings = JSON.parse(localStorage.getItem('learningAssistantSettings') || '{}');
      newUtterance.rate = settings.speechRate ?? 0.95;
      newUtterance.pitch = settings.pitch ?? 1;
      const voice = getPreferredVoice(speechSynthesis.getVoices(), settings.voiceURI);
      if (voice) {
        newUtterance.voice = voice;
        newUtterance.lang = voice.lang;
      }
    } catch {
      newUtterance.rate = 1;
      newUtterance.pitch = 1;
    }
    const reset = () => {
      if (currentPlayback !== playbackId.current) return;
      setIsPlaying(false);
      setIsPaused(false);
    };
    newUtterance.onend = reset;
    newUtterance.onerror = reset;
    
    speechSynthesis.speak(newUtterance);
    setIsPaused(false);
    setIsPlaying(true);
  };

  const handlePlay = () => {
    if (useNaturalVoice) {
      if (naturalAudio) {
        audioRef.current.play().then(() => {
          setIsPaused(false);
          setIsPlaying(true);
        }).catch(() => setNaturalError('Audio is ready. Press Play again to start it.'));
      } else if (!isGenerating) {
        generateNaturalAudio();
      }
      return;
    }
    if (!supported || !textToRead?.trim()) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
    } else {
      startFromBeginning();
    }
  };

  const handlePause = () => {
    if (useNaturalVoice && audioRef.current) {
      audioRef.current.pause();
      setIsPaused(true);
      setIsPlaying(false);
      return;
    }
    if (supported && isPlaying) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    if (useNaturalVoice && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }
    if (supported) {
      playbackId.current += 1;
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setIsPaused(false);
    }
  };

  const handleRepeat = () => {
    if (useNaturalVoice) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        handlePlay();
      } else {
        generateNaturalAudio();
      }
      return;
    }
    if (!supported || !textToRead?.trim()) return;
    startFromBeginning();
  };

  useEffect(() => {
    if (!naturalAudio) return undefined;
    const onEnded = () => {
      setIsPlaying(false);
      setIsPaused(false);
    };
    naturalAudio.addEventListener('ended', onEnded);
    return () => naturalAudio.removeEventListener('ended', onEnded);
  }, [naturalAudio]);

  return (
    <div className="tts-controls" role="group" style={{ display: 'flex', gap: '8px', margin: '16px 0', padding: '12px', border: '2px solid black', borderRadius: '8px' }} aria-label="Text to speech controls">
      {!useNaturalVoice && !supported && <span role="status">Text to speech is not supported in this browser.</span>}
      <button className="btn-high-contrast" style={{ marginBottom: 0, padding: '8px 16px', fontSize: '1rem' }} onClick={handlePlay} aria-label={`${useNaturalVoice ? (naturalAudio ? 'Play' : 'Create natural voice for') : 'Play'} ${label}`} disabled={(!useNaturalVoice && !supported) || !textToRead?.trim() || isPlaying || isGenerating}>
        <Play size={20} aria-hidden="true" /> {isGenerating ? 'Creating voice…' : useNaturalVoice && !naturalAudio ? 'Create natural voice' : 'Play'}
      </button>
      <button className="btn-high-contrast" style={{ marginBottom: 0, padding: '8px 16px', fontSize: '1rem' }} onClick={handlePause} aria-label={`Pause ${label}`} disabled={(!useNaturalVoice && !supported) || !isPlaying}>
        <Pause size={20} aria-hidden="true" /> Pause
      </button>
      <button className="btn-high-contrast" style={{ marginBottom: 0, padding: '8px 16px', fontSize: '1rem' }} onClick={handleStop} aria-label={`Stop ${label}`} disabled={(!useNaturalVoice && !supported) || (!isPlaying && !isPaused)}>
        <Square size={20} aria-hidden="true" /> Stop
      </button>
      <button className="btn-high-contrast" style={{ marginBottom: 0, padding: '8px 16px', fontSize: '1rem' }} onClick={handleRepeat} aria-label={`Repeat ${label}`} disabled={(!useNaturalVoice && !supported) || !textToRead?.trim() || isGenerating}>
        <Repeat size={20} aria-hidden="true" /> Repeat
      </button>
      {useNaturalVoice && <p aria-live="polite" style={{ flexBasis: '100%' }}>{isGenerating ? 'Creating a natural voice recording. This may take a few moments.' : naturalError || (naturalAudio ? 'Natural voice is ready. Press Play to listen.' : 'Natural voice uses Puter; sign-in may be required and free usage can change. Your explanation text is sent to Puter for speech generation.')}</p>}
      {naturalVoice && <button type="button" className="btn-high-contrast" style={{ marginBottom: 0, padding: '8px 16px', fontSize: '1rem' }} onClick={() => { audioRef.current?.pause(); setUseNaturalVoice(!useNaturalVoice); setIsPlaying(false); setIsPaused(false); }}>{useNaturalVoice ? 'Use device voice instead' : 'Use natural AI voice'}</button>}
    </div>
  );
}
