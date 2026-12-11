'use client';

import { useState } from 'react';

export default function Intro({ onEnter }: { onEnter: () => void }) {
  const [stage, setStage] = useState<'idle' | 'spin' | 'leave' | 'gone'>('idle');
  if (stage === 'gone') return null;

  function click() {
    if (stage !== 'idle') return;
    setStage('spin');
    setTimeout(() => { onEnter(); setStage('leave'); }, 1350);
    setTimeout(() => setStage('gone'), 2300);
  }

  return (
    <div id="intro" className={stage === 'leave' ? 'leave' : ''}>
      <button id="logoBtn" className={stage !== 'idle' ? 'spin' : ''} onClick={click} aria-label="Click the Solana logo to enter">
        <i className="ring" /><i className="ring" /><i className="ring" />
        <img src="/art/solana.webp" alt="Solana logo" />
        <svg className="hand" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 2l14 11.2-6.3.7 3.6 7.1-3.1 1.5-3.5-7.2L5 19.6z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <span className="hint">Click the logo</span>
      </button>
    </div>
  );
}
