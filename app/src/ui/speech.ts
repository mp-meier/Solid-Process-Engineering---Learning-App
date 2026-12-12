// Vorlesen per Web Speech API. Formeln werden grob in gesprochene Sprache übersetzt.

const GREEK: Record<string, string> = {
  alpha: 'Alpha', beta: 'Beta', gamma: 'Gamma', Gamma: 'Gamma', delta: 'Delta', Delta: 'Delta', varepsilon: 'Epsilon', epsilon: 'Epsilon',
  eta: 'Eta', theta: 'Theta', lambda: 'Lambda', mu: 'Mü', nu: 'Nü', pi: 'Pi', rho: 'Rho', sigma: 'Sigma', Sigma: 'Sigma', tau: 'Tau',
  phi: 'Phi', varphi: 'Phi', psi: 'Psi', omega: 'Omega', xi: 'Xi', kappa: 'Kappa', zeta: 'Zeta', chi: 'Chi',
};

const WORDS: Record<string, string> = {
  cdot: ' mal ', times: ' mal ', approx: ' ungefähr ', le: ' kleiner gleich ', leq: ' kleiner gleich ', ge: ' größer gleich ', geq: ' größer gleich ',
  lesssim: ' kleiner etwa ', gtrsim: ' größer etwa ', propto: ' proportional zu ', infty: ' unendlich ', to: ' gegen ', rightarrow: ' ergibt ',
  Rightarrow: ' daraus folgt ', partial: ' partiell ', sum: ' Summe ', int: ' Integral ', sqrt: ' Wurzel aus ', ln: ' l n ', exp: ' e hoch ',
  log: ' Logarithmus ', cos: ' Kosinus ', sin: ' Sinus ', dot: '', bar: '', overline: '', mathrm: '', text: '', left: '', right: '', quad: ' ', ',': ' ', ';': ' ',
};

/** Übersetzt einen TeX-Ausdruck in vorlesbaren Text (Näherung, keine vollständige Grammatik). */
export function texToSpeech(tex: string): string {
  let s = tex;
  for (let n = 0; n < 4; n++) s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 durch $2 ');
  s = s
    .replace(/\\sqrt\{([^{}]*)\}/g, ' Wurzel aus $1 ')
    .replace(/\^\{?2\}?/g, ' Quadrat ')
    .replace(/\^\{?3\}?/g, ' hoch 3 ')
    .replace(/\^\{([^{}]*)\}/g, ' hoch $1 ')
    .replace(/\^(-?\w)/g, ' hoch $1 ')
    .replace(/_\{([^{}]*)\}/g, ' $1 ')
    .replace(/_(\w)/g, ' $1 ')
    .replace(/\\([a-zA-Z]+|[,;])/g, (_, name: string) => GREEK[name] ?? WORDS[name] ?? ` ${name} `)
    .replace(/\{,\}/g, ',')
    .replace(/[{}]/g, ' ')
    .replace(/=/g, ' gleich ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 minus $2')
    .replace(/\s-\s?/g, ' minus ')
    .replace(/\+/g, ' plus ')
    .replace(/\//g, ' durch ')
    .replace(/</g, ' kleiner ')
    .replace(/>/g, ' größer ');
  return s.replace(/\s+/g, ' ').trim();
}

/** Fließtext mit $…$-Formeln in vorlesbaren Text. */
export function textToSpeech(text: string): string {
  return text
    .replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (_, a: string | undefined, b: string | undefined) => ` ${texToSpeech(a ?? b ?? '')} `)
    .replace(/[→⟹]/g, ' ergibt ')
    .replace(/≈/g, ' ungefähr ')
    .replace(/∝/g, ' proportional zu ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

function germanVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'de-DE' && v.localService) ?? voices.find((v) => v.lang.startsWith('de'));
}

/** Liest Text vor; das Promise erfüllt sich nach dem Ende oder beim Abbruch. */
export function speak(text: string, rate = 1): Promise<void> {
  return new Promise((resolve) => {
    if (!speechAvailable) return resolve();
    const u = new SpeechSynthesisUtterance(textToSpeech(text));
    u.lang = 'de-DE';
    u.rate = rate;
    const voice = germanVoice();
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (speechAvailable) speechSynthesis.cancel();
}
