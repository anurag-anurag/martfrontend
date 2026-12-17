import { priceLine } from '../../Shared/pricing.mjs';
import { useCallback,useEffect,useRef,useState } from 'react';
import { AudioLines,Pause,Play,RotateCcw,Square,Volume2,VolumeX } from 'lucide-react';
import { api,price } from '../services/api.js';
import { resolveBackendUrl } from '../services/runtime.js';
import { Dialog,Field,Select } from '../components/ui/index.jsx';
import { useBackgroundMusic } from '../components/customer/background-music.jsx';
import { localName,phrase } from '../utils/kiosk.js';

function scoreVoice(voice, locale) {
  const lang = (voice.lang || '').toLowerCase();
  const name = (voice.name || '').toLowerCase();
  let score = 0;
  if (lang === `${locale}-in`) score += 100;
  else if (lang.startsWith(locale)) score += 60;
  if (/natural|neural|online/.test(name)) score += 45;
  if (/google|microsoft/.test(name)) score += 20;
  if (/female|swara|neerja|heera|aditi|raveena|priya|kavya/.test(name)) score += 10;
  return score;
}

function describe(context, locale) {
  const t = (a, b) => phrase(locale, a, b);
  const { product, category, count, store, shopping, ticket, imageIndex, imageTotal, view, search, total } = context;
  if (ticket) {
    return t(
      'Show your request reference at the counter. You can pay the shopkeeper after staff verifies the items.',
      'काउंटर पर अपनी अनुरोध संख्या दिखाएँ। स्टाफ़ सामान की जाँच करने के बाद दुकानदार को भुगतान करें।',
    );
  }
  if (product) {
    const quote = store.experience.prices ? priceLine(product, '', 1000, 0, 0, product.pricingDay) : null;
    const name = localName(product, locale);
    const cost = quote ? price(quote.net, store.currency, locale) : null;
    const savings = quote?.savings
      ? t(
          'Original MRP: ' + price(quote.original, store.currency, locale) + '. Discount: ' + quote.percent + ' percent. Saving: ' + price(quote.savings, store.currency, locale) + '.',
          'मूल एमआरपी ' + price(quote.original, store.currency, locale) + '। ' + quote.percent + ' प्रतिशत छूट। बचत ' + price(quote.savings, store.currency, locale) + '।',
        )
      : null;
    const available = product.available ? t('Currently available.', 'अभी उपलब्ध है।') : t('Currently out of stock.', 'अभी उपलब्ध नहीं है।');
    const variants = product.variants?.map((item) => item.name).join(', ');
    const photoNote = imageTotal > 1
      ? t(`Photo ${(imageIndex ?? 0) + 1} of ${imageTotal}.`, `कुल ${imageTotal} चित्रों में से चित्र ${(imageIndex ?? 0) + 1}।`)
      : null;
    return [
      t(
        name + '. ' + (category ? 'Category: ' + localName(category, locale) + '. ' : '') + (cost ? 'Selling price: ' + cost + '.' : ''),
        name + '। ' + (category ? 'श्रेणी: ' + localName(category, locale) + '। ' : '') + (cost ? 'बिक्री मूल्य: ' + cost + '।' : ''),
      ),
      photoNote,
      savings,
      available,
      product.description,
      variants && t('Options: ' + variants + '.', 'विकल्प: ' + variants + '।'),
    ].filter(Boolean).join(' ');
  }
  if (shopping && store.experience.mode === 'shopping') {
    return t(
      'Your shopping list has ' + count + ' items. Add the available items to your bag, then generate a shopping request. Show the code to staff at the counter.',
      'आपकी खरीदारी सूची में ' + count + ' उत्पाद हैं। उपलब्ध उत्पाद बैग में जोड़ें, फिर खरीदारी अनुरोध बनाएं। काउंटर पर स्टाफ़ को कोड दिखाएं।',
    );
  }
  if (search) {
    return t(
      `Showing ${total ?? 0} results for ${search}. Tap any product to hear price and details.`,
      `${search} के लिए ${total ?? 0} उत्पाद दिख रहे हैं। कीमत और विवरण सुनने के लिए कोई उत्पाद चुनें।`,
    );
  }
  if (view === 'categories') {
    return t(
      'You are viewing all product categories. Tap any category to explore products inside it.',
      'आप सभी श्रेणियाँ देख रहे हैं। उत्पाद देखने के लिए कोई भी श्रेणी चुनें।',
    );
  }
  if (category) {
    return t(
      'You are browsing ' + category.name + '. Choose a product for the price, available variants and stock.',
      'आप ' + localName(category, locale) + ' देख रहे हैं। दाम, विकल्प और स्टॉक के लिए कोई उत्पाद चुनें।',
    );
  }
  return t(
    'Welcome to ' + store.name + '. Browse products by category, search items, or tap listen on any product card or image.' + (store.experience.mode === 'shopping' ? ' You can send a shopping request to the counter.' : ''),
    store.name + ' में आपका स्वागत है। यहाँ श्रेणी के अनुसार उत्पाद देखें, खोजें, या किसी भी उत्पाद या चित्र पर सुनें बटन दबाएं।' + (store.experience.mode === 'shopping' ? ' आप काउंटर पर खरीदारी अनुरोध भेज सकते हैं।' : ''),
  );
}

export function VoiceAssistant({ context, initialLocale, onClose }) {
  const [locale, setLocale] = useState(initialLocale);
  const [rate, setRate] = useState(context.store?.experience.voiceSpeed ?? 1);
  const [muted, setMuted] = useState(false);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const setSpeech = useBackgroundMusic()?.setSpeech;
  const speaking = state === 'starting' || state === 'speaking';

  useEffect(() => {
    if (!speaking) return;
    setSpeech?.(true);
    return () => setSpeech?.(false);
  }, [speaking, setSpeech]);

  const speech = typeof window !== 'undefined' ? window.speechSynthesis : null;
  const mockedSpeech = !!speech && typeof speech.speak === 'function' && !String(speech.speak).includes('[native code]');
  const [voices, setVoices] = useState(() => speech?.getVoices() || []);
  const [names, setNames] = useState([]);
  const audioRef = useRef(null);
  const engineRef = useRef('none');
  const cancelledRef = useRef(false);

  const matchingVoices = voices
    .filter((item) => item.lang?.toLowerCase().startsWith(locale))
    .sort((a, b) => scoreVoice(b, locale) - scoreVoice(a, locale));
  const voice = matchingVoices[0] || null;
  const audioAvailable = typeof window !== 'undefined' && typeof window.Audio === 'function' && !mockedSpeech;
  const deviceSpeechSupported = !!speech && typeof window.SpeechSynthesisUtterance === 'function';
  const canSpeak = !muted && (audioAvailable || (deviceSpeechSupported && (!!voice || locale === 'en')));

  const t = (a, b) => phrase(locale, a, b);
  const summary = describe(context, locale);
  const transcript = names.length
    ? summary + ' ' + t('Selected products: ', 'चुने गए उत्पाद: ') + names.map((product) => localName(product, locale)).join(', ') + '.'
    : summary;
  const volume = (context.store?.experience.voiceVolume ?? 100) / 100;

  useEffect(() => {
    if (!context.shopping?.length) return;
    const controller = new AbortController();
    const ids = [...new Set(context.shopping.map((item) => item.product))].slice(0, 12);
    Promise.all(ids.map((id) => api('/catalog/products/' + id, { signal: controller.signal }).catch(() => null)))
      .then((items) => { if (!controller.signal.aborted) setNames(items.filter(Boolean)); });
    return () => controller.abort();
  }, [context.shopping]);

  const stop = useCallback(() => {
    cancelledRef.current = true;
    const audio = audioRef.current;
    if (audio) {
      audio.onplay = null;
      audio.onpause = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    }
    speech?.cancel();
    engineRef.current = 'none';
    setState('idle');
  }, [speech]);

  useEffect(() => {
    const listener = () => setVoices(speech?.getVoices() || []);
    speech?.addEventListener('voiceschanged', listener);
    return () => {
      speech?.removeEventListener('voiceschanged', listener);
      stop();
    };
  }, [speech, stop]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [rate, volume, muted]);

  function speakViaDevice() {
    if (!deviceSpeechSupported || (!voice && locale === 'hi')) {
      setState('idle');
      setError(t('Speech is unavailable right now. Read the transcript below.', 'अभी आवाज़ उपलब्ध नहीं है। नीचे पाठ पढ़ें।'));
      return;
    }
    speech.cancel();
    engineRef.current = 'speech';
    const utterance = new window.SpeechSynthesisUtterance(transcript);
    utterance.lang = locale === 'hi' ? 'hi-IN' : 'en-IN';
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = 1.02;
    utterance.volume = volume;
    utterance.onstart = () => setState('speaking');
    utterance.onend = () => { engineRef.current = 'none'; setState('idle'); };
    utterance.onerror = (event) => {
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      engineRef.current = 'none';
      setState('idle');
      setError(t('Speech could not start. Read the transcript below.', 'आवाज़ शुरू नहीं हुई। नीचे पाठ पढ़ें।'));
    };
    setError('');
    setState('starting');
    try {
      speech.speak(utterance);
    } catch {
      engineRef.current = 'none';
      setState('idle');
      setError(t('Speech could not start.', 'आवाज़ शुरू नहीं हुई।'));
    }
  }

  function play() {
    if (!canSpeak) return;
    stop();
    cancelledRef.current = false;
    setError('');

    if (!audioAvailable) {
      speakViaDevice();
      return;
    }

    const url = resolveBackendUrl('/api/v1/catalog/speech?lang=' + encodeURIComponent(locale) + '&text=' + encodeURIComponent(transcript.slice(0, 1500)));
    const audio = new window.Audio(url);
    audioRef.current = audio;
    engineRef.current = 'audio';
    audio.playbackRate = rate;
    audio.volume = volume;
    audio.muted = muted;
    audio.onplay = () => { if (!cancelledRef.current) setState('speaking'); };
    audio.onpause = () => {
      if (!cancelledRef.current && !audio.ended && audio.currentTime > 0 && audio.currentTime < (audio.duration || Infinity)) {
        setState('paused');
      }
    };
    audio.onended = () => {
      if (cancelledRef.current) return;
      engineRef.current = 'none';
      audioRef.current = null;
      setState('idle');
    };
    audio.onerror = () => {
      if (cancelledRef.current) return;
      audioRef.current = null;
      speakViaDevice();
    };
    setState('starting');
    audio.play().catch(() => {
      if (cancelledRef.current) return;
      audioRef.current = null;
      speakViaDevice();
    });
  }

  function togglePause() {
    if (engineRef.current === 'audio' && audioRef.current) {
      if (state === 'paused') {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
        setState('paused');
      }
      return;
    }
    if (engineRef.current === 'speech' && speech) {
      if (state === 'paused') {
        speech.resume();
        setState('speaking');
      } else {
        speech.pause();
        setState('paused');
      }
    }
  }

  return (
    <Dialog drawer title={t('Voice assistant', 'आवाज़ सहायक')} onClose={onClose}>
      <div className="grid gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-tint text-accent">
            <AudioLines size={23} className={state === 'speaking' ? 'motion-safe:animate-pulse' : ''} />
          </span>
          <p aria-live="polite" className="text-sm font-semibold">
            {state === 'speaking'
              ? t('Speaking', 'बोल रहा है')
              : state === 'paused'
                ? t('Paused', 'रुका हुआ')
                : state === 'starting'
                  ? t('Starting speech', 'आवाज़ शुरू हो रही है')
                  : t('Ready to read', 'पढ़ने के लिए तैयार')}
          </p>
        </div>
        <Field label={t('Voice language', 'आवाज़ की भाषा')}>
          <Select value={locale} onChange={(event) => { stop(); setLocale(event.target.value); setError(''); }}>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </Select>
        </Field>
        <Field
          label={t('Speech speed', 'बोलने की गति') + ' · ' + rate}
          type="range"
          min=".65"
          max="1.45"
          step=".05"
          value={rate}
          onChange={(event) => setRate(Number(event.target.value))}
        />
        <div className="flex flex-wrap gap-2">
          <button className="primary" disabled={!canSpeak} onClick={play}><Play size={17} />{t('Play', 'चलाएं')}</button>
          <button className="secondary" disabled={state !== 'speaking' && state !== 'paused'} onClick={togglePause}>
            <Pause size={17} />{state === 'paused' ? t('Resume', 'फिर शुरू करें') : t('Pause', 'रोकें')}
          </button>
          <button className="secondary" disabled={state === 'idle'} onClick={stop}><Square size={17} />{t('Stop', 'बंद करें')}</button>
          <button className="secondary" disabled={!canSpeak} onClick={play}><RotateCcw size={17} />{t('Repeat', 'दोहराएं')}</button>
          <button className="secondary" aria-pressed={muted} onClick={() => { stop(); setMuted(!muted); }}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />} {muted ? t('Unmute', 'म्यूट हटाएं') : t('Mute', 'म्यूट')}
          </button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="rounded-2xl border border-line bg-soft p-4">
          <h3 className="mb-2">{t('Transcript', 'पाठ')}</h3>
          <p className="text-sm leading-relaxed text-muted">{transcript}</p>
        </div>
      </div>
    </Dialog>
  );
}
