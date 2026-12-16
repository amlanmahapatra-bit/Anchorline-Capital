'use client';
import { useState, type ReactNode } from 'react';

/** The eye button from the reference: hides or shows the balance figures. */
export function BalanceToggle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  return (
    <div className={`row spread ${hidden ? 'hide' : ''}`}>
      <div className="row blurme-wrap"><span className="row blurme" style={{ gap: 10 }}>{children}</span></div>
      <div className="row">
        <button type="button" className="eyebtn" aria-label={hidden ? 'Show balance' : 'Hide balance'} aria-pressed={hidden} onClick={() => setHidden((h) => !h)}>
          <svg viewBox="0 0 24 24">{hidden ? <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></> : <><path d="M3 3l18 18" /><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.3 3.9M6.6 7.4A17 17 0 0 0 2 12s3.6 6 10 6c1.7 0 3.2-.4 4.5-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>}</svg>
        </button>
        {right}
      </div>
    </div>
  );
}
