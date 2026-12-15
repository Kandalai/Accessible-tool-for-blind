import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function VoiceQuestionInput({ onTranscript, disabled = false }) {
  const recognitionRef = useRef(null);
  const stopRequestedRef = useRef(false);
  const [isListening, setIsListening] = useState(false);
  const [message, setMessage] = useState('');
  const Recognition = getRecognitionConstructor();

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const handleVoiceInput = () => {
    if (isListening) {
      stopRequestedRef.current = true;
      recognitionRef.current?.stop();
      return;
    }

    if (!Recognition) {
      setMessage('Voice input is not supported in this browser. Type your question instead.');
      return;
    }

    const recognition = new Recognition();
    let receivedSpeech = false;
    let failed = false;
    stopRequestedRef.current = false;
    recognition.lang = navigator.language || 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setMessage('Listening. Speak your question now.');
    };

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();
      if (!transcript) return;
      receivedSpeech = true;
      onTranscript(transcript);
      setMessage(`Voice input added: ${transcript}. Review it, then choose Ask Question.`);
    };

    recognition.onerror = (event) => {
      failed = true;
      const errors = {
        'not-allowed': 'Microphone access was denied. Allow microphone access for this site or type your question.',
        'service-not-allowed': 'The browser blocked voice recognition. Type your question instead.',
        'audio-capture': 'No microphone was found. Connect a microphone or type your question.',
        'no-speech': 'No speech was detected. Try again or type your question.',
        network: 'The browser voice service could not be reached. Try again or type your question.',
        aborted: 'Voice input was canceled.',
      };
      setMessage(errors[event.error] || 'Voice input could not start. Try again or type your question.');
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      if (failed || receivedSpeech) return;
      setMessage(stopRequestedRef.current
        ? 'Voice input stopped. Review your question before submitting.'
        : 'No speech was captured. Try again or type your question.');
    };

    recognitionRef.current = recognition;
    setMessage('Starting voice input. Your browser may ask for microphone access.');
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setMessage('Voice input could not start. Check microphone access or type your question.');
    }

  };

  if (!Recognition) {
    return <p role="status">Voice input is not supported in this browser. You can type your question instead.</p>;
  }

  return (
    <div className="voice-question-input">
      <p id="voice-question-help">Speak to fill in the question box. Review the words, then choose Ask Question to submit them.</p>
      <button
        className="btn-high-contrast"
        type="button"
        onClick={handleVoiceInput}
        disabled={disabled}
        aria-pressed={isListening}
        aria-busy={isListening}
        aria-describedby="voice-question-help"
      >
        {isListening ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
        {isListening ? 'Stop listening' : 'Ask by voice'}
      </button>
      <p role="status" aria-live="polite" aria-atomic="true">{message}</p>
    </div>
  );
}
