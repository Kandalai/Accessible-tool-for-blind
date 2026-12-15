import { useEffect, useRef, useState } from 'react';
import TTSPlayer from '../components/TTSPlayer';
import { getPreferredVoice, isNaturalVoice } from '../utils/speechVoices';

const SETTINGS_KEY = 'learningAssistantSettings';

function readSettings() {
  try {
    return { textSize: 110, speechRate: 0.95, pitch: 1, voiceURI: '', highContrast: false, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')) };
  } catch {
    return { textSize: 110, speechRate: 0.95, pitch: 1, voiceURI: '', highContrast: false };
  }
}

export default function Settings() {
  const [settings, setSettings] = useState(readSettings);
  const [voices, setVoices] = useState([]);
  const headingRef = useRef(null);
  const recommendedVoice = getPreferredVoice(voices);

  useEffect(() => {
    document.documentElement.dataset.contrast = settings.highContrast ? 'high' : 'standard';
    document.documentElement.style.fontSize = `${settings.textSize}%`;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return undefined;
    const refreshVoices = () => setVoices(window.speechSynthesis.getVoices());
    refreshVoices();
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
  }, []);

  function update(name, value) {
    setSettings((current) => ({ ...current, [name]: value }));
  }

  return (
    <section>
      <h2 tabIndex="-1" ref={headingRef}>Accessibility Settings</h2>
      <div className="card settings-form">
        <div>
          <label htmlFor="text-size">Text size: {settings.textSize}%</label>
          <input id="text-size" type="range" min="100" max="150" step="10" value={settings.textSize} onChange={(event) => update('textSize', Number(event.target.value))} />
        </div>
        <div>
          <label htmlFor="speech-voice">Speech voice</label>
          <select id="speech-voice" value={settings.voiceURI} onChange={(event) => update('voiceURI', event.target.value)}>
          <option value="">Automatic voice (natural if available)</option>
            {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang}){isNaturalVoice(voice) && recommendedVoice?.voiceURI === voice.voiceURI ? ' — recommended natural voice' : voice.default ? ' — device default' : ''}</option>)}
          </select>
          <p aria-live="polite">{voices.length ? (voices.some(isNaturalVoice) ? 'Automatic selection prefers a natural or neural voice installed on this device. Choose another voice here if you prefer.' : 'This device reports only its built-in voices, which can sound synthetic. Spoken explanations also offer an optional natural AI voice.') : 'No selectable voices were reported yet. The device default voice may still work.'} Available voices depend on your browser and device.</p>
        </div>
        <div>
          <label htmlFor="speech-rate">Speech speed: {settings.speechRate.toFixed(2)}×</label>
          <input id="speech-rate" type="range" min="0.75" max="1.15" step="0.05" value={settings.speechRate} onChange={(event) => update('speechRate', Number(event.target.value))} />
          <p>Slower speech can sound more natural. Applies to playback throughout the app.</p>
        </div>
        <div>
          <label htmlFor="speech-pitch">Voice pitch: {settings.pitch.toFixed(1)}</label>
          <input id="speech-pitch" type="range" min="0.8" max="1.2" step="0.1" value={settings.pitch} onChange={(event) => update('pitch', Number(event.target.value))} />
        </div>
        <div className="settings-checkbox">
          <input id="high-contrast" type="checkbox" checked={settings.highContrast} onChange={(event) => update('highContrast', event.target.checked)} />
          <label htmlFor="high-contrast">Use white text on a black background</label>
        </div>
        <div>
          <h3>Preview voice</h3>
          <TTSPlayer textToRead="Hello. This is a preview of your selected speech voice." label="voice sample" />
        </div>
        <button type="button" className="btn-high-contrast" onClick={() => setSettings({ textSize: 110, speechRate: 0.95, pitch: 1, voiceURI: '', highContrast: false })}>Reset settings</button>
        <p>Settings are saved in this browser.</p>
      </div>
    </section>
  );
}
