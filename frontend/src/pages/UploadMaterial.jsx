import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import TTSPlayer from '../components/TTSPlayer';
import VoiceQuestionInput from '../components/VoiceQuestionInput';
import { saveMaterial } from '../utils/materials';
import { askPuterForFreeResponse } from '../utils/puterAi';

function getUploadErrorMessage(error) {
  const response = error.response;
  if (!response) {
    return 'Could not reach the document service. Make sure the backend and AI service are running, then try again.';
  }

  const { status, statusText, data } = response;
  let serverMessage = '';

  if (data && typeof data === 'object') {
    serverMessage = data.message || data.detail || data.error || '';
  } else if (typeof data === 'string' && data.trim()) {
    const body = data.trim();
    const jsonStart = body.indexOf('{');
    if (jsonStart >= 0) {
      try {
        const parsed = JSON.parse(body.slice(jsonStart));
        serverMessage = parsed.message || parsed.detail || parsed.error || '';
      } catch {
        // Keep the response text below when it is not a JSON error body.
      }
    }
    if (!serverMessage) {
      serverMessage = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
    }
  }

  if (typeof serverMessage === 'string') {
    const jsonStart = serverMessage.indexOf('{');
    if (jsonStart >= 0) {
      try {
        const parsed = JSON.parse(serverMessage.slice(jsonStart));
        serverMessage = parsed.message || parsed.detail || parsed.error || serverMessage;
      } catch {
        // Keep the original message if the server embedded non-JSON text.
      }
    }
  }

  if (status === 413) return 'This file is too large. The upload limit is 25 MB.';
  if (status === 403) {
    return `The upload service refused this request (HTTP 403 Forbidden). This does not mean the PDF is invalid.${serverMessage ? ` Server response: ${serverMessage}` : ''}`;
  }

  return serverMessage || `The upload service returned HTTP ${status}${statusText ? ` ${statusText}` : ''}.`;
}

export default function UploadMaterial() {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [spokenExplanation, setSpokenExplanation] = useState('');
  const [explanationError, setExplanationError] = useState('');
  const [isExplaining, setIsExplaining] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  
  const headingRef = useRef(null);
  const resultsHeadingRef = useRef(null);

  useEffect(() => {
    if (headingRef.current) {
      headingRef.current.focus();
    }
  }, []);

  useEffect(() => {
    if (analysisResult) resultsHeadingRef.current?.focus();
  }, [analysisResult]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.size === 0) {
        setStatus('This file is empty. Choose a different file.');
        setFile(null);
        return;
      }
      if (selectedFile.size > 25 * 1024 * 1024) {
        setStatus('This file is larger than the 25 MB upload limit. Choose a smaller file.');
        setFile(null);
        return;
      }
      const supportedFile = /\.(pdf|jpe?g|png|pptx)$/i.test(selectedFile.name);
      if (!supportedFile) {
        setStatus("Error: Unsupported file type. Please upload PDF, JPG, PNG, or PowerPoint (.pptx).");
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setStatus(`Selected file: ${selectedFile.name}`);
    }
  };

  const handleAskQuestion = async () => {
    if (!question.trim()) return;
    setIsAsking(true);
    setAnswer("");
    
    try {
      const context = [
        `Extracted document text:\n${(analysisResult?.text_content || '').slice(0, 40000)}`,
        `Visual analysis:\n${analysisResult?.visual_analysis || 'No visual analysis was returned.'}`,
      ].join('\n\n');
      const prompt = [
        'You are a patient, clear tutor. Answer the student question using only the document context below.',
        'Use natural language and short sentences that sound good when read aloud.',
        'If the answer is not in the context, say so instead of guessing.',
        `Document context:\n${context}`,
        `Student question: ${question.trim()}`,
      ].join('\n\n');
      setAnswer(await askPuterForFreeResponse(prompt));
    } catch (error) {
      setAnswer(error.message || 'Could not get an answer. Check your Puter sign-in and try again.');
    } finally {
      setIsAsking(false);
    }
  };

  const handleCreateExplanation = async () => {
    if (!analysisResult) return;
    setIsExplaining(true);
    setSpokenExplanation('');
    setExplanationError('');
    try {
      const context = [
        `Extracted document text:\n${(analysisResult.text_content || '').slice(0, 40000)}`,
        `Visual analysis:\n${analysisResult.visual_analysis || 'No visual analysis was returned.'}`,
      ].join('\n\n');
      const question = [
        'Create a short spoken explanation of this learning material for a student.',
        'Write for listening, not for reading: use natural conversational language and short sentences.',
        'Start with the main idea, then explain important terms and how the ideas or visual parts relate.',
        'Do not read or copy the source text verbatim. Do not add facts, labels, or relationships that are not in the supplied context.',
        'If the context is incomplete or a diagram was not analyzed, say that clearly instead of guessing.',
        'Keep the explanation to about 120 to 180 words.',
      ].join(' ');
      const explanation = await askPuterForFreeResponse([
        'You are a patient, warm tutor explaining learning material to a student.',
        'Write for listening, not reading: use natural conversational language and short sentences.',
        'Start with the main idea, then explain key terms and how the ideas or visual parts relate.',
        'Do not copy the source text verbatim. Use only the provided context; do not invent facts, labels, or relationships.',
        'If the context is incomplete or a diagram was not analyzed, say so instead of guessing.',
        'Keep it about 120 to 180 words.',
        `Learning material:\n${context}`,
      ].join('\n\n'));
      setSpokenExplanation(explanation);
    } catch (error) {
      setExplanationError(error.response?.data?.answer || error.response?.data?.message || error.response?.data?.detail || error.message || 'Could not create an explanation. Please try again.');
    } finally {
      setIsExplaining(false);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setStatus("Please select a file first.");
      return;
    }

    setIsUploading(true);
    setStatus("Uploading and analyzing document... This may take a few moments.");
    setAnalysisResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('/api/documents/upload', formData);

      setStatus("Document analyzed successfully!");
      setIsUploading(false);
      
      if (response.data.analysis) {
        setAnalysisResult(response.data.analysis);
        saveMaterial(file.name, response.data.analysis);
      }

    } catch (error) {
      setIsUploading(false);
      setStatus(getUploadErrorMessage(error));
    }
  };

  return (
    <div className="upload-page">
      <h2 tabIndex="-1" ref={headingRef}>Upload Learning Material</h2>

      <div className="card">
        <label htmlFor="file-upload" style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
          Select a document, image, or PowerPoint presentation (PDF, JPG, PNG, PPTX)
        </label>
        <input 
          type="file" 
          id="file-upload" 
          accept=".pdf,.jpg,.jpeg,.png,.pptx"
          onChange={handleFileChange}
          aria-describedby="upload-status"
          disabled={isUploading}
        />
        
        <div id="upload-status" role="status" aria-live="polite" style={{ marginTop: '16px', fontWeight: 'bold' }}>
          {status && <p>{status}</p>}
        </div>
      </div>

      <button 
        className="btn-high-contrast" 
        onClick={handleUpload}
        disabled={!file || isUploading}
        aria-busy={isUploading}
      >
        {isUploading ? "Processing..." : "Upload and Analyze"}
      </button>

      {analysisResult && (
        <div className="card analysis-result" tabIndex="-1" style={{ marginTop: '24px' }}>
          <h3 tabIndex="-1" ref={resultsHeadingRef}>Analysis Results</h3>

          <section className="spoken-explanation" aria-labelledby="spoken-explanation-title">
            <h4 id="spoken-explanation-title">Spoken explanation</h4>
            <p id="explanation-help">Get a listener-friendly summary instead of a word-for-word reading. Puter may ask you to sign in; the document text is sent to it for the explanation and answers.</p>
            <button className="btn-high-contrast" type="button" onClick={handleCreateExplanation} disabled={isExplaining} aria-busy={isExplaining} aria-describedby="explanation-help">
              {isExplaining ? 'Creating explanation…' : spokenExplanation ? 'Create a new explanation' : 'Create spoken explanation'}
            </button>
            {isExplaining && <p role="status" aria-live="polite">Creating a plain-language explanation. This may take a few moments.</p>}
            {explanationError && <p role="alert">{explanationError}</p>}
            {spokenExplanation && (
              <div>
                <h5>Listen to the explanation</h5>
                <TTSPlayer textToRead={spokenExplanation} label="spoken explanation" naturalVoice />
                <details>
                  <summary>Read the explanation text</summary>
                  <p>{spokenExplanation}</p>
                </details>
              </div>
            )}
          </section>

          {analysisResult.text_content && (
            <div style={{ marginBottom: '16px' }}>
              <h4>Extracted Text</h4>
              <p style={{ whiteSpace: 'pre-wrap' }}>{analysisResult.text_content}</p>
              <details>
                <summary>Read the extracted text aloud, word for word</summary>
                <TTSPlayer textToRead={analysisResult.text_content} label="extracted text" />
              </details>
            </div>
          )}
          
          {analysisResult.visual_analysis && !analysisResult.visual_analysis.includes('MOCK MODE') && (
            <div>
              <h4>Visual Explanation</h4>
              <p style={{ whiteSpace: 'pre-wrap' }}>{analysisResult.visual_analysis}</p>
            </div>
          )}

          <form className="qa-section" onSubmit={(event) => { event.preventDefault(); handleAskQuestion(); }} style={{ marginTop: '32px', borderTop: '2px solid black', paddingTop: '16px' }}>
            <h3>Ask a Question</h3>
            <p>Ask a question about the uploaded document context.</p>
            {isAsking && <p role="status" aria-live="polite">Asking your question…</p>}
            <label htmlFor="upload-question">Your question</label>
            <input 
              id="upload-question"
              type="text" 
              value={question} 
              onChange={(e) => setQuestion(e.target.value)} 
              placeholder="e.g. What is the depletion region?" 
              style={{ width: '100%', padding: '12px', fontSize: '1rem', border: '2px solid black', marginBottom: '8px' }}
              required
            />

            <VoiceQuestionInput
              disabled={isAsking}
              onTranscript={(transcript) => setQuestion((current) => `${current.trim()} ${transcript}`.trim())}
            />
            
            <button className="btn-high-contrast" type="submit" disabled={isAsking || !question.trim()} aria-busy={isAsking}>
              {isAsking ? "Asking..." : "Ask Question"}
            </button>

            {answer && (
              <div aria-live="polite" style={{ marginTop: '16px', padding: '16px', backgroundColor: '#f0f0f0', border: '2px solid black' }}>
                <h4>Answer:</h4>
                <p>{answer}</p>
                <TTSPlayer textToRead={answer} label="answer" />
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
