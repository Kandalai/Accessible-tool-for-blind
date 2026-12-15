const naturalVoiceTerms = /natural|neural|online|premium|enhanced|studio/i;

export function isNaturalVoice(voice) {
  return Boolean(voice && naturalVoiceTerms.test(`${voice.name} ${voice.voiceURI}`));
}

export function getPreferredVoice(voices, selectedVoiceURI = '', language = '') {
  if (selectedVoiceURI) {
    const selected = voices.find((voice) => voice.voiceURI === selectedVoiceURI);
    if (selected) return selected;
  }

  const preferredLanguage = (language || (typeof navigator !== 'undefined' ? navigator.language : 'en'))
    .split('-')[0]
    .toLowerCase();
  const sameLanguage = voices.filter((voice) => voice.lang?.split('-')[0].toLowerCase() === preferredLanguage);
  const candidates = sameLanguage.length ? sameLanguage : voices;
  const naturalVoice = candidates
    .filter(isNaturalVoice)
    .sort((left, right) => Number(right.default) - Number(left.default))[0];

  return naturalVoice || candidates.find((voice) => voice.default) || candidates[0] || null;
}
