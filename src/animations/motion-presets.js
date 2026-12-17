/**
 * Centralized customer motion presets and adaptive tier helpers.
 * Keeps durations compact and GPU-compositor friendly (transform + opacity).
 */

export const MOTION_DURATIONS = {
  touch: 0.08,
  button: 0.12,
  small: 0.14,
  page: 0.16,
  sheet: 0.19,
  success: 0.26,
};

export const MOTION_SPRINGS = {
  snappy: { type: 'spring', stiffness: 520, damping: 36, mass: 0.72 },
  sheet: { type: 'spring', stiffness: 420, damping: 36, mass: 0.8 },
  gentle: { type: 'spring', stiffness: 360, damping: 32, mass: 0.82 },
  badge: { type: 'spring', stiffness: 540, damping: 26, mass: 0.65 },
};

export const MOTION_EASE = [0.22, 1, 0.36, 1];
export const MOTION_EXIT_EASE = [0.32, 0, 0.67, 0];

export function resolveMotionProfile(quality = 'high', { compact = false } = {}) {
  if (quality === 'disabled') {
    return {
      level: 'reduced',
      enablePageTransition: false,
      enableSheetSpring: false,
      enableRipple: false,
      enableSharedImage: false,
      enableCardPress: false,
      enableHaptics: false,
      durationScale: 0,
      transition: { duration: 0.01 },
      sheetTransition: { duration: 0.01 },
    };
  }
  if (quality === 'low') {
    return {
      level: 'lite',
      enablePageTransition: true,
      enableSheetSpring: false,
      enableRipple: false,
      enableSharedImage: false,
      enableCardPress: true,
      enableHaptics: compact,
      durationScale: 0.72,
      transition: { duration: 0.14, ease: 'easeOut' },
      sheetTransition: { duration: 0.18, ease: MOTION_EASE },
    };
  }
  if (quality === 'balanced') {
    return {
      level: 'balanced',
      enablePageTransition: true,
      enableSheetSpring: true,
      enableRipple: compact,
      enableSharedImage: false,
      enableCardPress: true,
      enableHaptics: compact,
      durationScale: 0.88,
      transition: { duration: 0.2, ease: MOTION_EASE },
      sheetTransition: { duration: 0.26, ease: MOTION_EASE },
    };
  }
  return {
    level: 'full',
    enablePageTransition: true,
    enableSheetSpring: true,
    enableRipple: true,
    enableSharedImage: true,
    enableCardPress: true,
    enableHaptics: compact,
    durationScale: 1,
    transition: { duration: MOTION_DURATIONS.page, ease: MOTION_EASE },
    sheetTransition: MOTION_SPRINGS.sheet,
  };
}

export function routeMotionVariants(direction = 1, { compact = false, level = 'full' } = {}) {
  if (level === 'reduced') {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  if (!compact || level === 'lite') {
    return {
      initial: { opacity: 0, y: 6 },
      animate: { opacity: 1, y: 0, transition: { duration: 0.15, ease: MOTION_EASE } },
      exit: { opacity: 0, transition: { duration: 0.1, ease: MOTION_EXIT_EASE } },
    };
  }
  const shift = direction >= 0 ? 12 : -10;
  return {
    initial: { opacity: 0, x: shift },
    animate: { opacity: 1, x: 0, transition: { duration: 0.16, ease: MOTION_EASE } },
    exit: { opacity: 0, transition: { duration: 0.1, ease: MOTION_EXIT_EASE } },
  };
}

export function tabMotionVariants(direction = 0, level = 'full') {
  if (level === 'reduced') {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  const lite = level === 'lite';
  const offsetX = lite || direction === 0 ? 0 : direction > 0 ? 10 : -10;
  const offsetY = offsetX === 0 ? 4 : 0;
  return {
    initial: { opacity: 0, x: offsetX, y: offsetY },
    animate: { opacity: 1, x: 0, y: 0, transition: { duration: 0.14, ease: MOTION_EASE } },
    exit: { opacity: 0, transition: { duration: 0.09, ease: MOTION_EXIT_EASE } },
  };
}

export function dropdownMotionVariants(level = 'full') {
  if (level === 'reduced') {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.96, y: -4 },
    animate: { opacity: 1, scale: 1, y: 0, transition: { duration: MOTION_DURATIONS.small, ease: MOTION_EASE } },
    exit: { opacity: 0, scale: 0.97, y: -3, transition: { duration: 0.12, ease: 'easeIn' } },
  };
}

export function toastMotionProps(level = 'full', compact = false) {
  if (level === 'reduced') {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
    };
  }
  return {
    initial: { opacity: 0, y: compact ? 14 : -12, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1, transition: { duration: MOTION_DURATIONS.small, ease: MOTION_EASE } },
    exit: { opacity: 0, y: compact ? 10 : -8, scale: 0.97, transition: { duration: 0.14, ease: 'easeIn' } },
  };
}

export function cardPressProps(profile) {
  if (!profile?.enableCardPress || profile.level === 'reduced') return {};
  return {
    whileTap: { scale: 0.98 },
    transition: { duration: MOTION_DURATIONS.touch, ease: MOTION_EASE },
  };
}

/**
 * Lightweight FLIP shared-element transition from a source card image rect
 * into a freshly mounted detail/gallery media element.
 */
export function animateSharedImageOpen(sourceRect, targetElement, level = 'full') {
  if (!sourceRect || !targetElement || level !== 'full') return;
  if (typeof window !== 'undefined' && window.innerWidth <= 1024) return;
  if (typeof targetElement.animate !== 'function') return;
  const targetRect = targetElement.getBoundingClientRect();
  if (!targetRect.width || !targetRect.height || !sourceRect.width || !sourceRect.height) return;

  const dx = sourceRect.left + sourceRect.width / 2 - (targetRect.left + targetRect.width / 2);
  const dy = sourceRect.top + sourceRect.height / 2 - (targetRect.top + targetRect.height / 2);
  const scaleX = Math.min(1.4, Math.max(0.28, sourceRect.width / targetRect.width));
  const scaleY = Math.min(1.4, Math.max(0.28, sourceRect.height / targetRect.height));

  if (Math.abs(dx) < 4 && Math.abs(dy) < 4 && Math.abs(scaleX - 1) < 0.04) return;
  targetElement.animate(
    [
      {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`,
        opacity: 0.82,
      },
      {
        transform: 'translate3d(0, 0, 0) scale(1, 1)',
        opacity: 1,
      },
    ],
    {
      duration: level === 'full' ? 280 : 210,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none',
    },
  );
}
