let puterScriptPromise;

export function loadPuter() {
  if (window.puter?.ai) return Promise.resolve(window.puter);
  if (!puterScriptPromise) {
    puterScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://js.puter.com/v2/';
      script.async = true;
      script.onload = () => window.puter?.ai
        ? resolve(window.puter)
        : reject(new Error('Puter could not start in this browser.'));
      script.onerror = () => {
        puterScriptPromise = null;
        reject(new Error('Could not connect to Puter. Check your connection and try again.'));
      };
      document.head.appendChild(script);
    });
  }
  return puterScriptPromise;
}
