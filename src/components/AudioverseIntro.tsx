/Users/adityapaikaray/.zprofile:19: no such file or directory: /opt/homebrew/bin/brew
import { useEffect, useState } from 'react';

const SESSION_KEY = 'audioverse-intro-played';
const INTRO_MS = 3550;

function shouldPlayIntro() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    // Storage may be disabled. Showing the intro once is preferable to blocking
    // the app or failing to render in restricted browser contexts.
    return true;
  }
}

function markIntroPlayed() {
  try { window.sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* storage is optional */ }
}

export function AudioverseIntro() {
  const [visible, setVisible] = useState(shouldPlayIntro);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!visible) return;
    markIntroPlayed();
    const timer = window.setTimeout(() => setVisible(false), reducedMotion ? 700 : INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [visible, reducedMotion]);

  if (!visible) return null;

  const dismiss = () => {
    markIntroPlayed();
    setVisible(false);
  };

  return (
    <div
      className={`audioverse-intro${reducedMotion ? ' audioverse-intro--reduced' : ''}`}
      role="dialog"
      aria-label="AUDIOVERSE AI introduction"
      aria-modal="true"
    >
      <button className="audioverse-intro__skip" type="button" autoFocus onClick={dismiss}>
        Skip intro <span aria-hidden="true">↗</span>
      </button>
      <div className="audioverse-intro__content">
        <svg className="audioverse-intro__wave" viewBox="0 0 520 96" role="img" aria-label="A lavender sound wave">
          <defs>
            <linearGradient id="audioverse-wave-line" x1="0" x2="1">
              <stop offset="0" stopColor="#F2F1F6" />
              <stop offset=".28" stopColor="#8075C3" />
              <stop offset=".72" stopColor="#8075C3" />
              <stop offset="1" stopColor="#F2F1F6" />
            </linearGradient>
          </defs>
          <path className="audioverse-intro__wave-path" d="M8 48h92l17-1 12-6 10-17 8 49 12-60 11 68 12-72 12 77 12-65 12 48 12-35 12 18 12-5h130" fill="none" stroke="url(#audioverse-wave-line)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path className="audioverse-intro__wave-halo" d="M8 48h92l17-1 12-6 10-17 8 49 12-60 11 68 12-72 12 77 12-65 12 48 12-35 12 18 12-5h130" fill="none" stroke="#8075C3" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="audioverse-intro__brand">
          <p className="audioverse-intro__eyebrow">AUDIOVERSE AI</p>
          <h1>Where Sound Becomes Art.</h1>
        </div>
        <p className="audioverse-intro__caption">Your creative studio for sound</p>
      </div>
    </div>
  );
}
