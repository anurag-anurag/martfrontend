import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronDown, Copy, ExternalLink, Globe2, Maximize2, Mic, MicOff, Minimize2, Minus, Package, Pause, Play, RotateCcw, Send, Settings2, ShoppingBag, Square, Trash2, Volume2, X } from 'lucide-react';
import { useAppMotion } from '../components/customer/app-motion.jsx';
import { AppBackIcon } from '../components/customer/app-icons.jsx';
import { SiaAvatar } from '../components/customer/sia-avatar.jsx';
import { useBackgroundMusic } from '../components/customer/background-music.jsx';
import { useSettings } from '../hooks/retail.js';
import { api, price } from '../services/api.js';
import { getSiaContext, runSiaAction, useSia } from '../store/sia.js';
import { ShoppingGuide } from './sia-shopping-guide.jsx';
import { filterFemaleVoices, siaLanguageTag, useSiaVoice } from './sia-voice.js';

const languageOptions = [['auto', 'Auto'], ['en', 'English'], ['hi', 'हिन्दी'], ['roman', 'Hindi (Roman)'], ['mixed', 'Hinglish'], ['both', 'English + हिन्दी']];
const siteLocale = { en: 'en-IN', hi: 'hi-IN', roman: 'hi-IN', mixed: 'hi-IN', both: 'hi-IN' };
const label = { home: 'Home', categories: 'Categories', search: 'Products', product: 'View product', bag: 'Shopping bag', offers: 'Offers',
  login: 'Sign in', register: 'Register', profile: 'Profile', bills: 'My bills', recent: 'Recently viewed', list: 'Shopping list', favourites: 'Favourites', theme: 'Apply theme', viewer: 'View in 3D', video: 'Product video', support: 'Customer support' };
const videoLabels = {
  close: ['Close product video', 'वीडियो बंद करें।'],
  open: ['Open video', 'वीडियो खोलें'], play: ['Play video', 'वीडियो चलाएं'], pause: ['Pause video', 'वीडियो रोकें'],
  mute: ['Mute video', 'वीडियो की आवाज़ बंद करें'], unmute: ['Unmute video', 'वीडियो की आवाज़ चालू करें'],
};
const greeting = {
  en: 'Choose a question or ask me directly.',
  hi: 'कोई सवाल चुनें या मुझसे सीधे पूछें।',
  roman: 'Koi sawaal chunein ya mujhse seedha poochhein.',
};
const access = (button, text) => ({ type: 'button', className: button, title: text, 'aria-label': text });
const set = value => useSia.setState(value);
const note = status => set({ status });
const itemKey = () => Date.now() + Math.random();
const completedReplies = new Set();

function TypedReplyParts({ id, parts, fresh, reduced, onProgress, onDone }) {
  const fullTexts = useMemo(() => parts.map(part => part.text || ''), [parts]);
  const totalChars = useMemo(() => fullTexts.reduce((sum, text) => sum + text.length, 0), [fullTexts]);
  const shouldType = Boolean(fresh && !reduced && totalChars > 0 && !completedReplies.has(id));
  const [shownCount, setShownCount] = useState(() => (shouldType ? 0 : totalChars));
  const doneRef = useRef(!shouldType);
  const progressRef = useRef(onProgress);
  const onDoneRef = useRef(onDone);
  useEffect(() => { progressRef.current = onProgress; onDoneRef.current = onDone; });

  useEffect(() => {
    if (!shouldType) {
      setShownCount(totalChars);
      if (!doneRef.current) {
        doneRef.current = true;
        onDoneRef.current?.();
      }
      return;
    }
    const step = Math.max(2, Math.ceil(totalChars / 68));
    let current = 0;
    let raf = 0;
    let lastTick = performance.now();
    const tick = now => {
      if (now - lastTick >= 16) {
        lastTick = now;
        current = Math.min(totalChars, current + step);
        setShownCount(current);
        progressRef.current?.();
      }
      if (current < totalChars) {
        raf = requestAnimationFrame(tick);
      } else {
        completedReplies.add(id);
        doneRef.current = true;
        onDoneRef.current?.();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id, shouldType, totalChars]);

  const typing = shownCount < totalChars;
  let remaining = shownCount;
  return parts.map((part, index) => {
    const full = part.text || '';
    const sliceLen = Math.max(0, Math.min(full.length, remaining));
    remaining -= sliceLen;
    if (!sliceLen && index > 0 && typing) return null;
    const isActivePart = typing && (remaining === 0 || index === parts.length - 1);
    return (
      <p key={part.locale} lang={siaLanguageTag(part.locale)}>
        {full.slice(0, sliceLen)}
        {isActivePart && <span className="sia-typing-caret" aria-hidden="true" />}
      </p>
    );
  });
}

function useSuggestions(input, typing) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!input) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await api('/sia/suggestions', { method: 'POST', body: input, signal: controller.signal });
        if (!controller.signal.aborted) setResult({ input, data });
      } catch { /* Suggestions are optional. The message can still be sent. */ }
    }, typing ? 420 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [input, typing]);
  return result?.input === input ? result?.data : null;
}

function StockStatus({ inStock, language }) {
  if (typeof inStock !== 'boolean') return null;
  const text = language === 'hi' ? (inStock ? 'स्टॉक में' : 'स्टॉक में नहीं') : (inStock ? 'In stock' : 'Out of stock');
  return <small className={'sia-stock ' + (inStock ? 'sia-stock-in' : 'sia-stock-out')}>{text}</small>;
}

function ProductSuggestions({ data, title, language, onSelect }) {
  if (!data?.items?.length) return null;
  return <section className="sia-suggestions" aria-label={title}>
    <h4>{title}</h4>
    <div className="sia-suggestion-grid">
      {data.items.map(item => <button type="button" key={item.id} onClick={() => onSelect(item)}>
        <span className="sia-suggestion-image">{item.image ? <img src={item.image} loading="lazy" decoding="async" alt=""
          onError={event => { event.currentTarget.hidden = true; }}/> : <Package size={16}/>}</span>
        <span className="sia-suggestion-name">
          <strong>{(language === 'hi' && item.nameHi) || item.name}</strong>
          <span className="sia-suggestion-meta">
            {Number.isFinite(item.price) && <small>{price(item.price, data.currency, language)}</small>}
            <StockStatus inStock={item.inStock} language={language}/>
          </span>
        </span>
        <ArrowUpRight className="sia-suggestion-arrow" size={13} aria-hidden="true"/>
      </button>)}
    </div>
  </section>;
}

function ResultCard({ card, entry, onAction, onAsk }) {
  const locale = entry.reply.language === 'hi' ? 'hi' : 'en';
  const name = (locale === 'hi' && card.nameHi) || card.name;
  const currency = entry.reply.currency;
  const quote = card.quote;
  const formatted = value => price(value, currency, locale);
  return <article className="sia-card">
    <div className="sia-card-top">
      <span className="sia-card-image">{card.image ? <img src={card.image} loading="lazy" decoding="async" alt="" onError={event => { event.currentTarget.hidden = true; }}/> : <Package size={20}/>}</span>
      <div>
        <strong>{name}</strong>
        {card.shade && <small>{card.shade}</small>}
        {quote && <div className="sia-card-price">{formatted(quote.total)} <small>{quote.qty / 1000} {quote.unit}</small></div>}
        {quote?.mrp > 0 && <small>MRP {formatted(quote.mrp)}</small>}
        {quote?.savings > 0 && <small className="sia-saving">Save {formatted(quote.savings)}</small>}
        <StockStatus inStock={card.inStock} language={locale}/>
      </div>
    </div>
    {!!card.shades.length && <div className="sia-swatches" aria-label="Catalogue shades">
      {card.shades.slice(0, 7).map(shade => <button type="button" className="sia-swatch" key={shade.key}
        title={shade.name + (shade.inStock === false ? ' · Out of stock' : '')}
        aria-label={shade.name + (shade.inStock === false ? ', out of stock' : '')}
        onClick={() => onAsk('Shade ' + shade.name, { product: card.id, context: { selected: { id: card.id, variant: shade.key } } })}>
        <span style={{ background: shade.color || 'var(--border)' }}/>{shade.name}
      </button>)}
    </div>}
    <div className="sia-card-actions">
      <button type="button" onClick={() => onAction({ kind: 'navigate', target: 'product', id: card.id })}>View <ArrowUpRight size={14}/></button>
      {card.model && <button type="button" onClick={() => onAction({ kind: 'navigate', target: 'viewer', id: card.id })}>3D <ExternalLink size={13}/></button>}
      {card.canAdd && <button type="button" className="sia-emphasis" onClick={() => onAction({ kind: 'cart', id: card.id, ...card.selection }, name)}><ShoppingBag size={14}/> Add</button>}
    </div>
  </article>;
}

function Settings({ state, voice }) {
  const change = event => set({ [event.target.name]: event.target.type === 'checkbox' ? event.target.checked
    : event.target.type === 'range' ? Number(event.target.value) : event.target.value });
  return (
    <section className="sia-settings sia-settings-mobile" aria-label="SIA settings">
      <div className="sia-settings-row">
        <label>
          <span>Reply language</span>
          <select name="language" aria-label="Reply language" value={state.language} onChange={change}>
            {languageOptions.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
        <label>
          <span>Mic language</span>
          <select name="recognitionLocale" aria-label="Microphone language" value={state.recognitionLocale} onChange={change}>
            <option value="auto">Match reply</option>
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">हिन्दी (भारत)</option>
          </select>
        </label>
      </div>
      <div className="sia-settings-toggles">
        <label className="setting-switch">
          <span>Read replies aloud</span>
          <span className="setting-toggle">
            <input type="checkbox" name="autoSpeak" checked={state.autoSpeak} onChange={change} />
            <span aria-hidden="true" />
          </span>
        </label>
        <label className="setting-switch">
          <span>Auto-send voice message</span>
          <span className="setting-toggle">
            <input type="checkbox" name="autoSend" checked={state.autoSend} onChange={change} />
            <span aria-hidden="true" />
          </span>
        </label>
        <label className="setting-switch">
          <span>Open requested sections</span>
          <span className="setting-toggle">
            <input type="checkbox" name="autoNavigate" checked={state.autoNavigate} onChange={change} />
            <span aria-hidden="true" />
          </span>
        </label>
      </div>
      <details className="sia-settings-more">
        <summary>Voice &amp; audio options</summary>
        <div className="sia-settings-more-body">
          <label>
            <span>Female voice</span>
            <select name="voice" aria-label="Female speech voice" value={state.voice} onChange={change}>
              <option value="">Automatic (Female)</option>
              {filterFemaleVoices(voice.voices).map(item => (
                <option key={item.voiceURI} value={item.voiceURI}>{item.name} · {item.lang}</option>
              ))}
            </select>
          </label>
          <div className="sia-settings-row">
            <label>
              <span>Speed ({state.rate}×)</span>
              <input type="range" name="rate" min=".7" max="1.4" step=".1" value={state.rate} onChange={change} />
            </label>
            <label>
              <span>Volume ({Math.round(state.volume * 100)}%)</span>
              <input type="range" name="volume" min="0" max="1" step=".1" value={state.volume} onChange={change} />
            </label>
          </div>
        </div>
      </details>
    </section>
  );
}

export default function SiaChat() {
  const state = useSia();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: site } = useSettings();
  const setSpeech = useBackgroundMusic()?.setSpeech;
  const mappedLanguage = state.language === 'auto' ? site?.locale || 'en' : state.language;
  const language = mappedLanguage === 'mixed' ? 'roman' : mappedLanguage === 'both' ? 'en' : mappedLanguage;
  const greetingInHindi = state.language === 'auto' || language === 'hi';
  const draftQuery = state.draft.trim().slice(0, 160);
  const lastEntry = state.messages.at(-1);
  const hasMessages = !!state.messages.length;
  const suggestionInput = useMemo(() => {
    if (!state.opened || state.pending) return null;
    if (draftQuery) return draftQuery.length >= 3 ? { query: draftQuery } : null;
    if (!hasMessages || state.guideOpen) return null;
    const cards = lastEntry?.reply?.cards || [];
    if (cards.length) {
      return { query: lastEntry.question.text.slice(0, 160), product: cards[0].id, exclude: cards.map(card => card.id) };
    }
    return null;
  }, [state.opened, state.pending, state.guideOpen, draftQuery, hasMessages, lastEntry]);
  const suggestions = useSuggestions(suggestionInput, !!draftQuery);
  const dialog = useRef(null);
  const textarea = useRef(null);
  const thread = useRef(null);
  const { profile: motionProfile, compact: compactMotion, haptic } = useAppMotion();
  const sheetSwipe = useRef(null);
  const request = useRef(null);
  const actionLock = useRef(false);
  const launchVersion = useRef(0);
  const [typingDoneIds, setTypingDoneIds] = useState({});
  const currentVersion = () => launchVersion.current;
  const voice = useSiaVoice({
    enabled: state.opened, settings: state, locale: mappedLanguage === 'both' ? (siteLocale[site?.locale] === 'hi-IN' ? 'hi' : 'en') : mappedLanguage,
    onDraft: draft => set({ draft }), onSend: text => void ask(text), setNotice: note,
  });
  useEffect(() => {
    set({ voiceState: voice.state || 'idle' });
    if (!['speaking', 'listening'].includes(voice.state)) return;
    setSpeech?.(true);
    return () => {
      setSpeech?.(false);
      set({ voiceState: 'idle' });
    };
  }, [setSpeech, voice.state]);

  useEffect(() => {
    if (!state.opened || !dialog.current) return;
    const active = document.activeElement;
    const pane = dialog.current;
    if (typeof pane.showModal === 'function') pane.showModal();
    return () => {
      if (pane.open) pane.close?.();
      active?.isConnected && active.focus?.({ preventScroll: true });
    };
  }, [state.opened]);
  useEffect(() => {
    const log = thread.current;
    if (!state.opened || !log) return;
    const behavior = motionProfile.level === 'reduced' ? 'auto' : 'smooth';
    if (!hasMessages) { log.scrollTop = 0; return; }
    const last = log.querySelector('.sia-turn:last-of-type');
    if (last?.classList.contains('sia-turn-reply')) {
      const top = last.getBoundingClientRect().top - log.getBoundingClientRect().top;
      log.scrollTo?.({ top: log.scrollTop + top - 12, behavior }) ?? (log.scrollTop += top - 12);
    } else {
      log.scrollTo?.({ top: log.scrollHeight, behavior }) ?? (log.scrollTop = log.scrollHeight);
    }
  }, [state.opened, state.messages, hasMessages, motionProfile.level]);
  useEffect(() => {
    const unsubscribe = useSia.subscribe((next, prior) => {
      if (next.messages.length === 0 && prior.messages.length > 0) request.current?.abort();
    });
    return () => { unsubscribe(); request.current?.abort(); };
  }, []);

  function hide(minimize = false) {
    voice.stopMic();
    voice.stopVoice();
    const pane = dialog.current;
    const doHide = () => {
      if (minimize) state.minimize();
      else state.close();
      if (!useSia.getState().opened) request.current?.abort();
      launchVersion.current += 1;
    };
    if (motionProfile.level !== 'reduced' && pane?.animate) {
      const exitTransform = compactMotion ? 'translate3d(0, 3.5rem, 0) scale(0.985)' : 'translate3d(0, 12px, 0) scale(0.975)';
      void pane.animate(
        [
          { opacity: 1, transform: pane.style.transform || 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 0, transform: exitTransform },
        ],
        { duration: compactMotion ? 200 : 170, easing: 'cubic-bezier(0.32, 0, 0.67, 0)', fill: 'forwards' },
      ).finished.then(doHide, doHide);
    } else doHide();
  }

  function clear() {
    request.current?.abort();
    voice.stopMic();
    voice.stopVoice();
    state.clear();
    launchVersion.current += 1;
    note('Started a new conversation.');
  }

  async function execute(action, confirm = false, replyLanguage = language) {
    if (actionLock.current) return;
    actionLock.current = true;
    try {
      if (confirm) note('Checking current stock…');
      else {
        hide(true);
        note(action.target === 'video'
          ? (replyLanguage === 'hi' ? 'वीडियो तैयार हो रहा है…' : 'Preparing the video…')
          : 'Opening ' + (label[action.target] || 'store') + '…');
      }
      await runSiaAction(action, navigate, location.pathname);
      if (confirm) {
        set({ cartAction: null, messages: [...useSia.getState().messages.slice(-31), { id: itemKey(), type: 'status', text: 'Added to your shopping bag.' }] });
        note('');
      } else if (action.target === 'video') note(replyLanguage === 'hi' ? 'वीडियो कंट्रोल भेज दिया।' : 'Video control requested.');
      else note((label[action.target] || 'Store') + ' opened.');
    } catch (error) {
      note(error.message || 'The store could not open this section.');
    } finally {
      actionLock.current = false;
    }
  }

  function onAction(action, name) {
    if (action.kind === 'cart') set({ cartAction: { action, name } });
    else void execute(action);
  }

  async function ask(value, options = {}) {
    const text = value.trim().slice(0, 800);
    const current = useSia.getState();
    if (!text || current.pending) return;
    voice.stopMic(true);
    voice.stopVoice();
    const token = currentVersion();
    const controller = new AbortController();
    request.current = controller;
    const context = { ...getSiaContext(/\b(?:bag|cart)\b.*\b(?:total|cost|price)\b|\b(?:total|cost|price)\b.*\b(?:bag|cart)\b|बैग.*कुल|कार्ट.*कुल/u.test(text)), ...options.context };
    const history = options.freshTopic
      ? []
      : current.messages
          .filter(item => item.type === 'user' || (item.type === 'reply' && !item.reply.retryable))
          .slice(-6)
          .map(item => ({
            role: item.type === 'user' ? 'user' : 'assistant',
            text: (item.type === 'user' ? item.text : item.reply.parts.map(part => part.text).join(' ')).slice(0, 800),
          }));
    const last = { text, ...(options.product ? { product: options.product } : {}), ...(options.context ? { context: options.context } : {}),
      ...(options.stayInChat ? { stayInChat: true } : {}), ...(options.freshTopic ? { freshTopic: true } : {}) };
    set({ pending: true, status: '', cartAction: null, guideOpen: false, ...(options.retry ? {} : { draft: '', last,
      messages: [...current.messages.slice(-30), { id: itemKey(), type: 'user', text: options.displayText || text }] }) });
    const timer = setTimeout(() => controller.abort('timeout'), 25000);
    try {
      const reply = await api('/sia/chat', { method: 'POST', signal: controller.signal, body: {
        message: text, language: options.language || (options.stayInChat && current.language === 'auto' ? language : current.language), siteLanguage: site?.locale === 'hi' ? 'hi' : 'en',
        context, memory: options.freshTopic ? {} : current.memory, ...(history.length ? { history } : {}), ...(options.product ? { product: options.product } : {}),
      } });
      if (currentVersion() !== token || controller.signal.aborted) return;
      if (!Array.isArray(reply.parts) || !reply.parts.length) throw new Error('SIA could not read this reply.');
      const actions = Array.isArray(reply.actions) ? reply.actions : [];
      const entry = { id: itemKey(), type: 'reply', reply: { ...reply, actions }, question: last, fresh: true };
      set({ pending: false, memory: reply.memory || {}, messages: [...useSia.getState().messages.slice(-31), entry] });
      const navigation = actions.find(action => action.kind === 'navigate' && action.automatic);
      const cart = actions.find(action => action.kind === 'cart');
      if (cart) onAction(cart, reply.cards?.[0]?.name);
      if (navigation && current.autoNavigate && !options.translate && !options.stayInChat && useSia.getState().opened) void execute(navigation, false, reply.language);
      else if (current.autoSpeak && useSia.getState().opened) voice.speak(reply.parts);
    } catch (error) {
      if (currentVersion() !== token || (controller.signal.aborted && controller.signal.reason !== 'timeout')) return;
      const text = error.status === 429 ? 'SIA is receiving too many requests. Please try again in a minute.'
        : 'SIA could not reach the store. Try that question again.';
      set({ messages: [...useSia.getState().messages.slice(-31), { id: itemKey(), type: 'error', text, question: last }] });
    } finally {
      clearTimeout(timer);
      if (request.current === controller) { request.current = null; set({ pending: false }); }
    }
  }

  async function copy(parts) {
    try { await navigator.clipboard.writeText(parts.map(part => part.text).join('\n\n')); note('Reply copied.'); }
    catch { note('Select the reply text to copy it.'); }
  }

  if (!state.opened) return null;
  const listening = ['listening', 'starting'].includes(voice.state);
  const isSpeaking = ['speaking', 'paused'].includes(voice.state);
  const recentReply = [...state.messages].reverse().find(item => item.type === 'reply')?.reply;
  const mood = listening ? 'listening' : isSpeaking ? voice.state : state.pending ? 'thinking' : recentReply?.mood || 'idle';
  const selectSuggestion = item => void ask(language === 'hi' && item.nameHi ? item.nameHi : item.name,
    { product: item.id, context: { selected: undefined }, stayInChat: !!state.guideTopic });
  const relatedTitle = language === 'hi' ? 'मिलते-जुलते उत्पाद' : 'Related products';
  const markTypingDone = id => {
    setTypingDoneIds(prev => (prev[id] ? prev : { ...prev, [id]: true }));
  };
  const scrollThreadBottom = () => {
    const el = thread.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  const guide = {
    language,
    onTopic: (id, query, displayText) => {
      set({ guideTopic: id, guideOpen: !id });
      if (query) void ask(query, { displayText, stayInChat: true, freshTopic: true });
    },
    onAsk: (query, displayText) => void ask(query, { displayText, stayInChat: true, freshTopic: true }),
    onType: () => {
      note(language === 'hi' ? 'उत्पाद का नाम और ब्रांड लिखें।' : 'Enter the product name and brand.');
      textarea.current?.focus();
    },
  };
  return <dialog ref={dialog} open={typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal ? true : undefined}
    className={'sia-panel' + (state.expanded ? ' sia-expanded' : '')} aria-labelledby="sia-title"
    data-compact-motion={compactMotion || undefined}
    onCancel={event => { event.preventDefault(); hide(); }}>
    <div className="sia-frame">
      <header className="sia-header"
        onPointerDown={event => {
          if (!compactMotion || event.button > 0 || event.target.closest('button')) return;
          sheetSwipe.current = { id: event.pointerId, y: event.clientY, dy: 0 };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={event => {
          const drag = sheetSwipe.current;
          if (!drag || drag.id !== event.pointerId || !dialog.current) return;
          drag.dy = Math.max(0, event.clientY - drag.y);
          if (drag.dy > 0) dialog.current.style.transform = `translate3d(0, ${drag.dy}px, 0)`;
        }}
        onPointerUp={event => {
          const drag = sheetSwipe.current;
          if (!drag || drag.id !== event.pointerId || !dialog.current) return;
          sheetSwipe.current = null;
          if (drag.dy > 82) {
            haptic('selection');
            hide(true);
          } else {
            dialog.current.style.transform = '';
          }
        }}
        onPointerCancel={() => {
          sheetSwipe.current = null;
          if (dialog.current) dialog.current.style.transform = '';
        }}>
        {compactMotion && (
          <button type="button" className="mobile-back-btn" aria-label="Back" onClick={() => { haptic('selection'); hide(true); }}>
            <AppBackIcon size={20}/>
          </button>
        )}
        <SiaAvatar state={mood}/>
        <div className="sia-heading"><h2 id="sia-title">SIA <span>AI</span></h2><p>{recentReply?.mode === 'assisted' ? 'AI-assisted shopping' : 'Virtual shopping assistant'}</p></div>
        <div className="sia-window-controls">
          <button {...access('sia-icon', 'Settings')} aria-expanded={state.settingsOpen} onClick={() => set({ settingsOpen: !state.settingsOpen })}><Settings2 size={17}/></button>
          <button {...access('sia-icon', 'Minimize chat')} onClick={() => hide(true)}><Minus size={17}/></button>
          <button {...access('sia-icon sia-expand', state.expanded ? 'Reduce chat size' : 'Expand chat')} onClick={() => set({ expanded: !state.expanded })}>{state.expanded ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}</button>
          <button {...access('sia-icon', 'Close chat')} onClick={() => hide()}><X size={20}/></button>
        </div>
      </header>
      {state.settingsOpen && <Settings state={state} voice={voice}/>}
      <div ref={thread} className="sia-thread" aria-label="Conversation" role="log" aria-live="polite" aria-relevant="additions">
        {!hasMessages && <div className="sia-welcome">
          <div className="sia-welcome-intro">
            <div className="sia-welcome-stage"><SiaAvatar state="welcome"/></div>
            <div>
              <h3>{greetingInHindi
                ? <><span lang="hi-IN">नमस्ते,</span>{' '}<span lang="en-IN">I am SIA</span></>
                : <span lang="en-IN">Namaste, I’m SIA</span>}</h3>
              <p lang={siaLanguageTag(language)}>{greeting[language] || greeting.en}</p>
              {mappedLanguage === 'both' && <p lang="hi-IN">{greeting.hi}</p>}
            </div>
          </div>
          {!state.guideOpen && <ShoppingGuide {...guide}/>}
        </div>}
        {state.messages.map(item => <motion.div
          key={item.id}
          initial={motionProfile.level === 'reduced' ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.19, ease: [0.22, 1, 0.36, 1] }}
          className={'sia-turn sia-turn-' + item.type}>
          {item.type !== 'reply' && <div className="sia-bubble">{item.text}
            {item.type === 'error' && <button className="sia-inline" type="button" onClick={() => void ask(item.question.text, { ...item.question, retry: true })}><RotateCcw size={14}/> Retry</button>}
          </div>}
          {item.type === 'reply' && (() => {
            const revealReady = !item.fresh || motionProfile.level === 'reduced' || completedReplies.has(item.id) || typingDoneIds[item.id];
            return <>
            <div className="sia-bubble">
              <TypedReplyParts
                id={item.id}
                parts={item.reply.parts}
                fresh={item.fresh}
                reduced={motionProfile.level === 'reduced'}
                onProgress={scrollThreadBottom}
                onDone={() => markTypingDone(item.id)}
              />
              {revealReady && item.reply.retryable && <button className="sia-inline" type="button" disabled={state.pending}
                onClick={() => void ask(item.question.text, { ...item.question, retry: true })}><RotateCcw size={14}/> Retry</button>}
            </div>
            {revealReady && !!item.reply.cards?.length && <motion.div
              initial={motionProfile.level === 'reduced' ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="sia-results" aria-label="Product matches">
              {item.reply.cards.map(card => <ResultCard key={card.id} card={card} entry={item} onAction={onAction} onAsk={(text, options) => void ask(text, options)}/>)}
            </motion.div>}
            {revealReady && !!item.reply.actions.length && <div className="sia-card-actions">
              {item.reply.actions.filter(action => action.kind === 'navigate').map(action => <button type="button" key={action.target} onClick={() => void execute(action, false, item.reply.language)}>
                <ArrowUpRight size={15}/>{action.target === 'video'
                    ? (videoLabels[action.command]?.[item.reply.language === 'hi' ? 1 : 0] || label.video)
                    : label[action.target] || 'Open section'}</button>)}
            </div>}
            <div className="sia-message-tools">
              <button {...access('sia-icon', 'Read or replay reply')} onClick={() => voice.speak(item.reply.parts)} disabled={!voice.canSpeak}><Volume2 size={16}/></button>
              <button {...access('sia-icon', 'Copy reply')} onClick={() => void copy(item.reply.parts)}><Copy size={15}/></button>
              {item.reply.language !== 'both' && <button {...access('sia-icon', 'Reply in English and Hindi')} onClick={() => void ask(item.question.text, { ...item.question, language: 'both', retry: true, translate: true })}><Globe2 size={15}/></button>}
            </div>
            {revealReady && item === lastEntry && !draftQuery && <ProductSuggestions data={suggestions} title={relatedTitle}
              language={language} onSelect={selectSuggestion}/>}
          </>;
          })()}
          {item === lastEntry && (item.type === 'reply' || item.type === 'error') && state.guideTopic && !state.pending &&
            <ShoppingGuide {...guide} active={state.guideTopic}/>}
        </motion.div>)}
        {state.guideOpen && !state.pending && <ShoppingGuide {...guide} focusHeading/>}
        {state.pending && <div className="sia-thinking" role="status"><span aria-hidden="true"><i/><i/><i/></span> {language === 'hi' ? 'सोच रही हूँ…' : 'Thinking…'}</div>}
      </div>
      {state.cartAction && <aside className="sia-confirm" aria-label="Confirm bag update">
        <div><strong>Add {state.cartAction.name || 'this product'}?</strong><small>Quantity {state.cartAction.action.quantity / 1000}</small></div>
        <button type="button" className="sia-inline" onClick={() => set({ cartAction: null })}>Cancel</button>
        <button type="button" className="sia-emphasis" onClick={() => void execute(state.cartAction.action, true)}><Check size={15}/> Confirm</button>
      </aside>}
      <footer className="sia-footer">
        {!!draftQuery && <ProductSuggestions data={suggestions} title={relatedTitle} language={language} onSelect={selectSuggestion}/>}
        {state.status && <p className="sia-status" role="status">{state.status}</p>}
        {(listening || isSpeaking) && <div className="sia-voice-controls" data-voice-mode={listening ? 'listening' : voice.state}>
          <span className="sia-live-bars" aria-hidden="true"><i/><i/><i/><i/></span>
          <span>{listening ? 'Listening…' : voice.state === 'paused' ? 'Paused' : 'Speaking…'}</span>
          {listening ? <>
            <button {...access('sia-icon', 'Finish recording')} onClick={() => { haptic('selection'); voice.stopMic(true); }}><Check size={16}/></button>
            <button {...access('sia-icon', 'Cancel recording')} onClick={() => { haptic('selection'); voice.stopMic(); set({ draft: '' }); }}><MicOff size={16}/></button>
          </> : <>
            <button {...access('sia-icon', voice.state === 'paused' ? 'Resume voice' : 'Pause voice')} onClick={voice.state === 'paused' ? voice.resume : voice.pause}>{voice.state === 'paused' ? <Play size={16}/> : <Pause size={16}/>}</button>
            <button {...access('sia-icon', 'Stop speaking')} onClick={() => { haptic('selection'); voice.stopVoice(); }}><Square size={15}/></button>
          </>}
        </div>}
        <form className="sia-composer" onSubmit={event => { event.preventDefault(); haptic('light'); void ask(state.draft); }}>
          <button {...access('sia-icon sia-mic', listening ? 'Finish recording' : 'Use microphone')}
            aria-pressed={listening} disabled={state.pending} onClick={() => { haptic('light'); listening ? voice.stopMic(true) : voice.listen(); }}><Mic size={19}/></button>
          <textarea ref={textarea} value={state.draft} rows={1} maxLength={800} aria-label="Ask SIA"
            autoComplete="off" placeholder={language === 'hi' ? 'SIA से कुछ भी पूछें…' : 'Ask SIA anything…'}
            onFocus={() => requestAnimationFrame(() => textarea.current?.scrollIntoView?.({ block: 'nearest' }))}
            onChange={event => set({ draft: event.target.value })}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); haptic('light'); void ask(state.draft); }
            }}/>
          <button type="submit" title="Send message" aria-label="Send message" className="sia-send" disabled={!state.draft.trim() || state.pending}><Send size={18}/></button>
        </form>
        <div className="sia-footer-line">
          <button type="button" className="sia-inline" onClick={() => set({ settingsOpen: !state.settingsOpen })}><Globe2 size={13}/>{languageOptions.find(([value]) => value === state.language)?.[1]} <ChevronDown size={12}/></button>
          {!voice.canListen && <small>Type to chat</small>}
          <button type="button" className="sia-inline" onClick={clear}><Trash2 size={13}/> New chat</button>
        </div>
      </footer>
    </div>
  </dialog>;
}
