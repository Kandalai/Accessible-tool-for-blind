import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TTSPlayer from '../components/TTSPlayer';
import VoiceQuestionInput from '../components/VoiceQuestionInput';
import { getCurrentAnalysis } from '../utils/materials';
import { askPuterForFreeResponse } from '../utils/puterAi';

export default function AskQuestion() {
  const [analysis] = useState(() => {
    const current = getCurrentAnalysis();
    if (current) return current;
    try {
      return JSON.parse(sessionStorage.getItem('learningAssistantAnalysis') || 'null');
    } catch {
      return null;
    }
  });
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!question.trim() || !analysis) return;

    setIsAsking(true);
    setError('');
    setAnswer('');
    try {
      const context = `Extracted text: ${analysis.text_content || ''}. Visual analysis: ${analysis.visual_analysis || ''}`;
      const prompt = [
        'You are a patient, clear tutor. Answer using only the supplied learning-material context.',
        'Use short, natural sentences that sound clear when read aloud. If the answer is not in the context, say so instead of guessing.',
        `Learning-material context:\n${context}`,
        `Student question: ${question.trim()}`,
      ].join('\n\n');
      setAnswer(await askPuterForFreeResponse(prompt));
    } catch (requestError) {
      const message = requestError.response?.data?.message || requestError.response?.data?.detail || requestError.message || 'Could not get an answer. Please try again.';
      setError(message);
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <section>
      <h2 tabIndex="-1" ref={headingRef}>Ask a Question</h2>
      {!analysis ? (
        <div className="card">
          <p>Upload and analyze a learning material first. Your latest analysis is kept for this browser tab.</p>
          <Link className="btn-high-contrast" to="/upload">Upload Learning Material</Link>
        </div>
      ) : (
        <form className="card" onSubmit={handleSubmit}>
          <p>Ask about your latest uploaded material.</p>
          <p>Your question and the saved material context are sent to Puter AI when you choose Ask Question. Puter may ask you to sign in.</p>
          <label htmlFor="question-input">Your question</label>
          <input
            id="question-input"
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="For example: What is the depletion region?"
            required
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px', fontSize: '1rem', border: '2px solid black', margin: '8px 0 16px' }}
          />
          <VoiceQuestionInput
            disabled={isAsking}
            onTranscript={(transcript) => setQuestion((current) => `${current.trim()} ${transcript}`.trim())}
          />
          <button className="btn-high-contrast" type="submit" disabled={isAsking || !question.trim()}>
            {isAsking ? 'Asking…' : 'Ask Question'}
          </button>
          {isAsking && <p role="status" aria-live="polite">Asking your question…</p>}
          {error && <p role="alert">{error}</p>}
          {answer && <div aria-live="polite"><h3>Answer</h3><p>{answer}</p><TTSPlayer textToRead={answer} /></div>}
        </form>
      )}
      <p><Link to="/upload">Upload another material</Link></p>
    </section>
  );
}
