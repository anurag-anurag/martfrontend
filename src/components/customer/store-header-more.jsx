import { useEffect, useId, useRef, useState } from 'react';
import { Ellipsis, Volume2, VolumeX } from 'lucide-react';
import { feedbackOf } from '../../../Shared/feedback.mjs';
import { testFeedback, useCustomerFeedback } from '../../services/feedback.js';
import { phrase } from '../../utils/kiosk.js';

export function ShoppingSoundsButton({ defaults, language }) {
  const personal = useCustomerFeedback(state => state.personal);
  const save = useCustomerFeedback(state => state.save);
  const preferences = feedbackOf(defaults, personal);
  const enabled = preferences.enabled && preferences.sound;
  const label = phrase(language, 'Shopping sounds', 'खरीदारी की आवाज़ें');
  const Icon = enabled ? Volume2 : VolumeX;

  return <button type="button" className="icon-button header-icon" aria-pressed={enabled} aria-label={label}
    disabled={!preferences.enabled} onClick={() => {
      save({ ...personal, sound: !enabled });
      if (!enabled) void testFeedback('product-added', preferences.volume);
    }}>
    <Icon size={19} aria-hidden="true" />
    <span>{label}</span>
  </button>;
}

export function StoreHeaderMore({ label, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return <div ref={root} className="store-header-more" onKeyDown={event => {
    if (!open || event.key !== 'Escape') return;
    event.stopPropagation();
    close();
  }}>
    <button ref={trigger} className="icon-button header-icon" type="button" aria-label={label} title={label}
      aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
      <Ellipsis size={21} aria-hidden="true"/>
    </button>
    <div className="store-header-popover" id={id} hidden={!open} onClick={event => {
      if (event.target.closest('button:not(:disabled)')) close();
    }}>{children}</div>
  </div>;
}
