import { AppBackIcon } from './app-icons.jsx';
import { useAppMotion } from './app-motion.jsx';

export function MobileScreenHeader({
  title,
  titleAccessory = null,
  subtitle = '',
  backLabel = 'Back',
  onBack,
  actions = null,
}) {
  const { haptic } = useAppMotion();
  return (
    <header className="mobile-screen-header">
      <button
        type="button"
        className="mobile-back-btn"
        aria-label={backLabel}
        onClick={() => {
          haptic('selection');
          onBack?.();
        }}
      >
        <AppBackIcon size={21} />
      </button>
      <div className="mobile-screen-titles">
        {titleAccessory ? <div className="dialog-title-row"><h1>{title}</h1>{titleAccessory}</div> : <h1>{title}</h1>}
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions ? <div className="mobile-screen-actions">{actions}</div> : <span className="mobile-header-spacer" aria-hidden="true" />}
    </header>
  );
}
