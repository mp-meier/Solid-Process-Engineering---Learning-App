import { useEffect, useRef, useState } from 'preact/hooks';
import { questions } from '../content';
import { buildExamQueue } from '../engine/session';
import type { Settings } from '../engine/settings';
import type { OralQuestion } from '../model';
import { speak, speechAvailable, stopSpeaking } from './speech';
import { Tex } from './tex';

type Phase = 'idle' | 'prompt' | 'think' | 'answer' | 'gap';

const PHASE_TEXT: Record<Phase, string> = {
  idle: 'Pausiert',
  prompt: 'Frage',
  think: 'Denkpause – antworte laut',
  answer: 'Musterantwort',
  gap: 'Gleich geht es weiter',
};

/**
 * Freihändiger Audio-Modus: Frage vorlesen → Denkpause → Musterantwort vorlesen → nächste Frage.
 * Nur mündliche Fragen, zufällige Reihenfolge. Beeinflusst den Lernstand nicht.
 */
export function AudioMode({ settings, onSettingsChange, onExit }: { settings: Settings; onSettingsChange: (s: Settings) => void; onExit: () => void }) {
  const [queue] = useState(() => buildExamQueue(questions, 1000).map((id) => questions.find((q) => q.id === id) as OralQuestion));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [countdown, setCountdown] = useState(0);
  const run = useRef(0);

  const q = queue[idx];

  const wait = (seconds: number, token: number) =>
    new Promise<boolean>((resolve) => {
      let left = seconds;
      setCountdown(left);
      const t = setInterval(() => {
        if (run.current !== token) {
          clearInterval(t);
          return resolve(false);
        }
        left--;
        setCountdown(left);
        if (left <= 0) {
          clearInterval(t);
          resolve(true);
        }
      }, 1000);
    });

  const play = async (from: number) => {
    const token = ++run.current;
    for (let i = from; i < queue.length; i++) {
      if (run.current !== token) return;
      setIdx(i);
      const item = queue[i];
      setPhase('prompt');
      await speak(item.prompt);
      if (run.current !== token) return;
      setPhase('think');
      if (!(await wait(settings.audioPause, token))) return;
      setPhase('answer');
      await speak(`Musterantwort. ${item.model_answer}`);
      if (run.current !== token) return;
      setPhase('gap');
      if (!(await wait(3, token))) return;
    }
    setPhase('idle');
  };

  const pause = () => {
    run.current++;
    stopSpeaking();
    setPhase('idle');
  };

  const skip = (delta: number) => {
    const next = Math.min(queue.length - 1, Math.max(0, idx + delta));
    pause();
    setIdx(next);
  };

  useEffect(() => () => pause(), []);

  if (!speechAvailable) {
    return (
      <main class="screen">
        <p class="msg err">Dieser Browser unterstützt keine Sprachausgabe.</p>
        <button type="button" class="btn block" onClick={onExit}>
          Zurück
        </button>
      </main>
    );
  }

  return (
    <main class="screen audio">
      <header class="session-bar">
        <button type="button" class="btn ghost small" onClick={onExit}>
          ✕ Beenden
        </button>
        <span class="progress-text">
          <strong>Audio · </strong>
          {idx + 1} / {queue.length}
        </span>
      </header>

      {q ? (
        <article class="card">
          <p class="label">
            {PHASE_TEXT[phase]}
            {(phase === 'think' || phase === 'gap') && countdown > 0 && ` · ${countdown} s`}
          </p>
          <h2 class="prompt">
            <Tex text={q.prompt} />
          </h2>
          {phase === 'answer' && (
            <div class="model-answer">
              <Tex text={q.model_answer} />
            </div>
          )}
        </article>
      ) : (
        <p>Keine mündlichen Fragen vorhanden.</p>
      )}

      <div class="audio-controls">
        <button type="button" class="btn" onClick={() => skip(-1)} aria-label="Vorherige Frage">
          ⏮
        </button>
        {phase === 'idle' ? (
          <button type="button" class="btn primary xl" onClick={() => void play(idx)}>
            ▶ Abspielen
          </button>
        ) : (
          <button type="button" class="btn primary xl" onClick={pause}>
            ❚❚ Pause
          </button>
        )}
        <button type="button" class="btn" onClick={() => skip(1)} aria-label="Nächste Frage">
          ⏭
        </button>
      </div>

      <label class="field">
        <span>Denkpause</span>
        <select value={settings.audioPause} onChange={(e) => onSettingsChange({ ...settings, audioPause: Number((e.target as HTMLSelectElement).value) })}>
          {[10, 20, 30, 45, 60, 90].map((s) => (
            <option key={s} value={s}>
              {s} s
            </option>
          ))}
        </select>
      </label>
      <p class="hint">Liest nur mündliche Fragen vor, in zufälliger Reihenfolge. Der Lernstand wird nicht verändert. Bildschirm bitte anlassen.</p>
    </main>
  );
}
