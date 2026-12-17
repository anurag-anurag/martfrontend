import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { dropdownMotionVariants } from '../../animations/motion-presets.js';

function readOptions(select) {
  return Array.from(select.options).flatMap((option, index) => option.hidden ? [] : [{
    index,
    text: option.label,
    disabled: option.disabled || (option.parentElement.tagName === 'OPTGROUP' && option.parentElement.disabled),
  }]);
}

function menuPosition(trigger, count) {
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const leftEdge = viewport?.offsetLeft ?? 0;
  const topEdge = viewport?.offsetTop ?? 0;
  const rightEdge = leftEdge + (viewport?.width ?? document.documentElement.clientWidth);
  const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight);
  const gap = 6;
  const gutter = 8;
  const width = Math.min(Math.max(rect.width, 224), rightEdge - leftEdge - 2 * gutter);
  const below = bottomEdge - rect.bottom - gap - gutter;
  const above = rect.top - topEdge - gap - gutter;
  const desired = Math.min(304, count * 46 + 12);
  const opensUp = below < desired && above > below;
  return {
    opensUp,
    left: Math.min(Math.max(rect.left, leftEdge + gutter), rightEdge - width - gutter),
    width,
    maxHeight: Math.min(304, Math.max(0, opensUp ? above : below)),
    ...(opensUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
  };
}

export function Select({
  id,
  children,
  className,
  disabled,
  required,
  value,
  defaultValue,
  onChange,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  ...props
}) {
  const generated = useId();
  const buttonId = id || generated;
  const listId = generated + '-options';
  const valueId = generated + '-value';
  const errorId = generated + '-error';
  const trigger = useRef(null);
  const native = useRef(null);
  const list = useRef(null);
  const activeOption = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const [text, setText] = useState('');
  const [popup, setPopup] = useState(null);
  const [active, setActive] = useState(-1);
  const [invalid, setInvalid] = useState(false);

  useLayoutEffect(() => {
    setText(native.current.selectedOptions[0]?.label || '');
    setPopup(menu => disabled ? null : menu && { ...menu, options: readOptions(native.current) });
  }, [children, value, defaultValue, disabled]);

  useEffect(() => {
    const select = native.current;
    const form = select.form;
    let frame;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setText(select.selectedOptions[0]?.label || '');
        setInvalid(false);
        setPopup(null);
      });
    };
    form?.addEventListener('reset', reset);
    return () => {
      form?.removeEventListener('reset', reset);
      cancelAnimationFrame(frame);
    };
  }, []);

  const open = !!popup && !disabled;
  useEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const dialog = button.closest('dialog[open]');
    const viewport = window.visualViewport;
    let frame;
    const close = () => setPopup(null);
    const closeOutside = event => {
      const target = event.target;
      if (!(target instanceof Node) || (!trigger.current?.contains(target) && !list.current?.contains(target))) close();
    };
    const reposition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setPopup(menu => menu && { ...menu, style: menuPosition(button, menu.options.length) });
      });
    };
    // The trigger's inner dialog frame can animate while the menu stays viewport-fixed.
    const followScroll = event => {
      if (!(event.target instanceof Node) || !list.current?.contains(event.target)) reposition();
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) close();
    });
    visibility.observe(button);
    const size = new ResizeObserver(reposition);
    size.observe(button);
    document.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('scroll', followScroll, { capture: true, passive: true });
    window.addEventListener('resize', reposition);
    viewport?.addEventListener('resize', reposition);
    viewport?.addEventListener('scroll', reposition);
    dialog?.addEventListener('animationend', reposition);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      size.disconnect();
      document.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('scroll', followScroll, true);
      window.removeEventListener('resize', reposition);
      viewport?.removeEventListener('resize', reposition);
      viewport?.removeEventListener('scroll', reposition);
      dialog?.removeEventListener('animationend', reposition);
    };
  }, [open]);

  useLayoutEffect(() => {
    const option = activeOption.current;
    const menu = list.current;
    if (!option || !menu) return;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < menu.scrollTop) menu.scrollTop = top;
    if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [active, open]);

  function show(edge) {
    const button = trigger.current;
    const options = readOptions(native.current);
    const enabled = options.filter(option => !option.disabled);
    if (!options.length) return;
    const selected = enabled.find(option => option.index === native.current.selectedIndex);
    const initial = edge === 'first' ? enabled[0] : edge === 'last' ? enabled.at(-1) : selected || enabled[0];
    typed.current = { text: '', at: 0 };
    setActive(initial?.index ?? -1);
    setPopup({
      options,
      host: button.closest('dialog[open]') || document.fullscreenElement || document.body,
      compact: !!button.closest('.kiosk[data-app-layout]'),
      style: menuPosition(button, options.length),
    });
  }

  function choose(index) {
    const select = native.current;
    if (index >= 0 && select.selectedIndex !== index) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    setPopup(null);
  }

  function handleKey(event) {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
        event.preventDefault();
        show(key === 'Home' ? 'first' : key === 'End' ? 'last' : undefined);
      }
      return;
    }
    if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setPopup(null);
      return;
    }
    if (key === 'Tab' || key === 'Enter' || key === ' ') {
      if (key !== 'Tab') event.preventDefault();
      choose(active);
      return;
    }

    const options = popup.options.filter(option => !option.disabled);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      event.preventDefault();
      const index = options.findIndex(option => option.index === active);
      const next = key === 'Home' ? 0 : key === 'End' ? options.length - 1 :
        Math.min(options.length - 1, Math.max(0, index + (key === 'ArrowDown' ? 1 : -1)));
      if (options[next]) setActive(options[next].index);
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const now = Date.now();
      const previous = now - typed.current.at < 650 ? typed.current.text : '';
      const prefix = (previous + key).toLocaleLowerCase();
      typed.current = { text: prefix, at: now };
      const match = options.find(option => option.text.toLocaleLowerCase().startsWith(prefix));
      if (match) setActive(match.index);
    }
  }

  function handleInvalid(event) {
    event.preventDefault();
    setInvalid(true);
    const form = event.currentTarget.form;
    const first = form && Array.from(form.elements).find(control => control.willValidate && !control.validity.valid);
    if (!first || first === native.current) requestAnimationFrame(() => trigger.current?.focus());
  }

  const described = [describedBy, text && valueId, invalid && errorId].filter(Boolean).join(' ');
  return <span className={['select-field', className].filter(Boolean).join(' ')}>
    <button
      ref={trigger}
      id={buttonId}
      type="button"
      role="combobox"
      className="select-trigger"
      disabled={disabled}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={described || undefined}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active >= 0 ? listId + '-' + active : undefined}
      aria-required={required || undefined}
      aria-invalid={invalid || undefined}
      onClick={() => {
        if (open) setPopup(null);
        else {
          trigger.current.focus({ preventScroll: true });
          show();
        }
      }}
      onKeyDown={handleKey}
      onBlur={() => setPopup(null)}
    >
      <span id={valueId} className="select-value" title={text || undefined}>{text || '—'}</span>
      <span className="select-arrow" aria-hidden="true"><ChevronDown size={17} strokeWidth={1.8}/></span>
    </button>
    <select
      {...props}
      ref={native}
      className="sr-only select-native"
      tabIndex={-1}
      aria-hidden="true"
      disabled={disabled}
      required={required}
      value={value}
      defaultValue={defaultValue}
      onChange={event => {
        if (value == null) setText(event.currentTarget.selectedOptions[0]?.label || '');
        setInvalid(!event.currentTarget.validity.valid);
        onChange?.(event);
      }}
      onInvalid={handleInvalid}
    >{children}</select>
    {invalid && <span id={errorId} className="select-error" role="alert">
      {document.documentElement.lang === 'hi' ? 'एक विकल्प चुनें।' : 'Choose an option.'}
    </span>}
    {typeof document !== 'undefined' && createPortal(
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            key={listId}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-labelledby={label ? undefined : labelledBy || buttonId}
            className="select-menu"
            data-compact={popup.compact || undefined}
            variants={dropdownMotionVariants(document.documentElement.dataset.motionLevel || 'full')}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ ...popup.style, transformOrigin: popup.style?.opensUp ? 'bottom center' : 'top center' }}
            onMouseDown={event => event.preventDefault()}
          >
            {popup.options.map(option => {
              const selected = option.index === native.current.selectedIndex;
              return <li
                key={option.index}
                ref={option.index === active ? activeOption : undefined}
                id={listId + '-' + option.index}
                role="option"
                aria-selected={selected}
                aria-disabled={option.disabled || undefined}
                data-active={option.index === active || undefined}
                onClick={option.disabled ? undefined : () => choose(option.index)}
              >
                <span>{option.text}</span>
                {selected && <Check size={17} strokeWidth={1.9} aria-hidden="true"/>}
              </li>;
            })}
          </motion.ul>
        )}
      </AnimatePresence>,
      popup?.host || document.body,
    )}
  </span>;
}
