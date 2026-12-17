import { useCallback, useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  readAnimationPreference,
  resolveAnimationQuality,
  writeAnimationPreference,
} from '../utils/performance.js';

export function useAnimationQuality(policy = {}) {
  const reduced = useReducedMotion();
  const [preference, setPreferenceState] = useState(readAnimationPreference);

  useEffect(() => {
    const onCustom = (event) => {
      if (event.detail) setPreferenceState(event.detail);
    };
    const onStorage = (event) => {
      if (event.key === 'smartmart-animation-quality' || event.key === null) {
        setPreferenceState(readAnimationPreference());
      }
    };
    window.addEventListener('smartmart-animation-quality', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('smartmart-animation-quality', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setPreference = useCallback((value) => {
    const next = writeAnimationPreference(value);
    setPreferenceState(next);
  }, []);

  const config = useMemo(
    () => resolveAnimationQuality(preference, policy, reduced),
    [preference, policy, reduced],
  );

  return { ...config, setPreference };
}
