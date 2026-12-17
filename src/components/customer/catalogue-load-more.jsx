
import { useEffect, useRef, useState } from 'react';
import { phrase } from '../../utils/kiosk.js';

/* Compact Premium Solar Spinner */

function SolarSpinner() {
  return (
    <span
      aria-hidden="true"
      className="
        relative inline-flex
        h-6 w-6 shrink-0
        items-center justify-center
      "
    >
      {/* Golden outer ring */}

      <span
        className="
          absolute inset-0
          rounded-full border-2
          border-transparent
          border-t-amber-500
          border-r-orange-500

          motion-safe:animate-spin
          motion-safe:[animation-duration:1000ms]

          dark:border-t-amber-300
          dark:border-r-orange-400
        "
      />

      {/* Reverse violet inner ring */}

      <span
        className="
          absolute inset-[5px]
          rounded-full border-2
          border-transparent
          border-b-violet-600
          border-l-violet-500

          motion-safe:animate-spin
          motion-safe:[animation-duration:1500ms]
          motion-safe:[animation-direction:reverse]

          dark:border-b-violet-300
          dark:border-l-violet-400
        "
      />

      {/* Small glowing centre */}

      <span
        className="
          h-1 w-1 rounded-full
          bg-amber-500
          shadow-[0_0_5px_#f59e0b80]
          dark:bg-amber-300
        "
      />
    </span>
  );
}


/* Load More Component */

export function CatalogueLoadMore({
  language,
  onLoad,
  busy,
  failed = false,
  categories = false,
  advancePastEmpty = false,
}) {
  const trigger = useRef(null);
  const stateRef = useRef({ onLoad, busy, failed, advancePastEmpty, lastLoadAt: 0 });
  stateRef.current.onLoad = onLoad;
  stateRef.current.busy = busy;
  stateRef.current.failed = failed;
  stateRef.current.advancePastEmpty = advancePastEmpty;

  const [showBusy, setShowBusy] = useState(false);

  const t = (en, hi) =>
    phrase(language, en, hi);

  useEffect(() => {
    if (!busy) {
      setShowBusy(false);
      return;
    }
    const timer = setTimeout(() => setShowBusy(true), 150);
    return () => clearTimeout(timer);
  }, [busy]);

  /* Stabilized automatic scroll loading without observer churn or flicker */

  useEffect(() => {
    const target = trigger.current;

    if (!target || typeof IntersectionObserver !== 'function') {
      return;
    }

    let previousY = window.scrollY;
    let scrolledDown = false;
    let nearEnd = false;
    let cooldownTimer = 0;

    const tryLoad = () => {
      const current = stateRef.current;
      if (current.busy || current.failed || !nearEnd) return;
      if (!scrolledDown && !current.advancePastEmpty) return;

      const now = Date.now();
      const elapsed = now - current.lastLoadAt;
      if (elapsed < 420) {
        clearTimeout(cooldownTimer);
        cooldownTimer = setTimeout(tryLoad, 420 - elapsed);
        return;
      }

      current.lastLoadAt = now;
      scrolledDown = false;
      current.onLoad();
    };

    const onScroll = () => {
      const y = window.scrollY;
      if (y > previousY + 4) {
        scrolledDown = true;
      }
      previousY = y;
      tryLoad();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        nearEnd = entry.isIntersecting;
        tryLoad();
      },
      {
        rootMargin: '0px 0px 100px 0px',
      }
    );

    observer.observe(target);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      clearTimeout(cooldownTimer);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);


  /* Hindi and English labels */

  const label = categories
    ? t(
        'Load more categories',
        'और श्रेणियाँ देखें'
      )
    : t(
        'Load more products',
        'और उत्पाद देखें'
      );

  const loadingLabel = categories
    ? t(
        'Loading more categories',
        'श्रेणियाँ लोड हो रही हैं'
      )
    : t(
        'Loading more products',
        'उत्पाद लोड हो रहे हैं'
      );

  const retryLabel = categories
    ? t(
        'Retry loading categories',
        'श्रेणियाँ फिर से लोड करें'
      )
    : t(
        'Retry loading products',
        'उत्पाद फिर से लोड करें'
      );

  const errorMessage = categories
    ? t(
        'Unable to load more categories.',
        'श्रेणियाँ लोड नहीं हो सकीं।'
      )
    : t(
        'Unable to load more products.',
        'उत्पाद लोड नहीं हो सके।'
      );


  /* Compact transparent layout */

  return (
    <div
      ref={trigger}
      className="
        mx-auto flex w-full
        flex-col items-center
        justify-center
        gap-1 px-2 py-2
      "
    >
      {failed && !busy && (
        <p
          role="alert"
          className="
            m-0 text-center
            text-xs text-rose-600
            dark:text-rose-300
          "
        >
          {errorMessage}
        </p>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={onLoad}
        aria-busy={busy}
        aria-label={
          busy
            ? loadingLabel
            : failed
              ? retryLabel
              : label
        }
        className={`
          group inline-flex
          min-h-[44px]
          min-w-[11rem]
          w-auto max-w-full
          items-center justify-center
          gap-2

          rounded-full
          border border-[var(--border)]
          bg-[var(--card)]
          px-4 py-2

          text-xs font-semibold
          leading-none

          shadow-none
          outline-none

          sm:text-[13px]

          focus-visible:ring-2
          focus-visible:ring-[var(--focus)]

          motion-safe:transition-colors
          motion-safe:duration-150

          ${
            showBusy
              ? `
                cursor-wait
                opacity-90
                text-[var(--ink)]
              `
              : failed
                ? `
                  cursor-pointer
                  border-rose-500/40
                  text-rose-600
                  hover:text-rose-700
                  dark:text-rose-300
                `
                : `
                  cursor-pointer
                  text-[var(--accent-text)]
                  hover:border-[var(--accent)]
                `
          }
        `}
      >
        {showBusy ? (
          <>
            <SolarSpinner />
            <span>{loadingLabel}</span>
          </>
        ) : (
          <>
            {failed ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4 shrink-0"
              >
                <path d="M20 7v5h-5" />
                <path d="M20 12a8 8 0 1 0-2.4 5.7" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="
                  h-4 w-4 shrink-0
                  motion-safe:transition-transform
                  motion-safe:group-hover:translate-y-0.5
                "
              >
                <path d="M12 4v15" />
                <path d="m6 13 6 6 6-6" />
              </svg>
            )}

            <span>
              {failed ? retryLabel : label}
            </span>
          </>
        )}
      </button>

      <span
        role="status"
        aria-live="polite"
        className="sr-only"
      >
        {busy ? loadingLabel : ''}
      </span>
    </div>
  );
}
