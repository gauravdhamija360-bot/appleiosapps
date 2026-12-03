import { useState } from 'react';
import { getConsent, setConsent } from '../analytics.js';

/** Cookie consent for Google Analytics (Consent Mode v2). The choice is remembered on this device. */
export default function ConsentBanner() {
  const [visible, setVisible] = useState(() => !getConsent());
  if (!visible) return null;
  const choose = (c) => { setConsent(c); setVisible(false); };
  return (
    <div className="consent" role="dialog" aria-label="Cookie preferences">
      <p>
        We use cookies to understand how visitors use this site so we can improve it.
        No personal details are shared with analytics.
      </p>
      <div className="consent-actions">
        <button className="btn btn-secondary btn-sm" onClick={() => choose('denied')}>Decline</button>
        <button className="btn btn-primary btn-sm" onClick={() => choose('granted')}>Accept</button>
      </div>
    </div>
  );
}
