import { useEffect, useRef, useState } from 'react';

const recognitionErrors = {
  'not-allowed': 'Microphone permission was denied. You can still type your message.',
  'service-not-allowed': 'Voice recognition is disabled on this device.',
  'audio-capture': 'No working microphone was found.',
  'no-speech': 'I didn’t hear anything. Please try again or type your message.',
  network: 'The browser’s voice service could not connect. You can still type.',
};
const recordedLocale = { hi: 'hi-IN', roman: 'hi-IN', mixed: 'hi-IN', en: 'en-IN' };
const femaleVoicePattern = /google\s*हिन्दी|\b(?:swara|neerja|kalpana|heera|aditi|raveena|priya|kavya|ananya|kajal|tara|lekha|veena|meera|neha|pooja|shruti|divya|vandana|rashmi|kiran|google uk english female|google us english|samantha|zira|jenny|aria|sonia|hazel|libby|natasha|clara|victoria|karen|moira|tessa|fiona|kate|ava|allison|female|woman|girl)\b/i;
const maleVoicePattern = /\b(?:ravi|hemant|prabhat|madhur|rishi|david|mark|george|daniel|james|guy|brian|eric|christopher|andrew|ryan|roger|steffan|tony|william|richard|liam|connor|mitchell|sam|alex|fred|aaron|arthur|oliver|thomas|arjun|kabir|rohan|rahul|manish|karan|ankit|male|man|boy)\b/i;

export function isMaleVoice(voice) {
  const id = `${voice?.name || ''} ${voice?.voiceURI || ''}`;
  if (femaleVoicePattern.test(id)) return false;
  return maleVoicePattern.test(id) || /(?:hi-in-x-hi[cd]|en-in-x-en[bd]|en-gb-x-(?:gbb|rjs|fis)|en-us-x-(?:iol|iom|tpd|sfg))/i.test(id);
}

export function isFemaleVoice(voice) {
  const id = `${voice?.name || ''} ${voice?.voiceURI || ''}`;
  if (isMaleVoice(voice)) return false;
  return femaleVoicePattern.test(id) || /(?:hi-in-x-hi[ae]|en-in-x-en[ace]|en-gb-x-gba|en-us-x-tpf)/i.test(id);
}

export function filterFemaleVoices(voices = []) {
  const noMale = voices.filter(item => /^(hi|en)[-_]/i.test(item.lang || '') && !isMaleVoice(item));
  return [...noMale].sort((a, b) => {
    const score = item => (isFemaleVoice(item) ? 40 : 0) +
      (/natural|neural|online|google/i.test(item.name || '') ? 20 : 0) +
      (/[-_]IN$/i.test(item.lang || '') ? 10 : 0);
    return score(b) - score(a);
  });
}

function selectFemaleVoice(allVoices = [], tag = 'en-in', preferredUri = '') {
  const nonMale = allVoices.filter(item => !isMaleVoice(item));
  const pool = nonMale.length ? nonMale : allVoices;
  if (!pool.length) return null;

  const preferred = preferredUri && nonMale.find(item => item.voiceURI === preferredUri);
  if (preferred) return preferred;

  const lower = tag.toLowerCase();
  const hinglish = lower === 'hi-latn';
  const lang = hinglish ? 'hi-in' : lower;
  const base = lang.split('-')[0];
  const score = voice => {
    const vLang = (voice.lang || '').toLowerCase();
    const vBase = vLang.split('-')[0];
    let total = 0;
    if (isFemaleVoice(voice)) total += 120;
    else if (!isMaleVoice(voice)) total += 40;
    if (/natural|neural|online|google/i.test(voice.name || '')) total += 35;
    if (hinglish) {
      if (vLang === 'hi-in' || vLang === 'en-in') total += 30;
      else if (vBase === 'hi' || vBase === 'en') total += 15;
    } else {
      if (vLang === lang) total += 40;
      else if (vBase === base) total += 25;
      if (vLang.endsWith('-in')) total += 12;
      if (vBase === 'hi' || vBase === 'en') total += 5;
    }
    return total;
  };
  return [...pool].sort((a, b) => score(b) - score(a))[0];
}

function prepareSpeechText(text = '', lang = 'en-in') {
  const base = lang.split('-')[0];
  const isHindi = base === 'hi' || lang === 'hi-latn';
  return String(text)
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/₹\s?([\d,]+(?:\.\d{1,2})?)/g, (_, num) => `${num} ${isHindi ? 'रुपये' : 'rupees'}`)
    .replace(/\s*[·•|—]\s*/g, ', ')
    .replace(/\s*&\s*/g, isHindi ? ' aur ' : ' and ')
    .replace(/[*_`#]+/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function siaLanguageTag(locale) {
  if (locale === 'hi') return 'hi-IN';
  if (locale === 'roman' || locale === 'mixed') return 'hi-Latn';
  if (locale === 'en') return 'en-IN';
  try {
    return Intl.getCanonicalLocales(locale)[0] || 'en-IN';
  } catch {
    return 'en-IN';
  }
}

export function useSiaVoice({ enabled, settings, locale, onDraft, onSend, setNotice }) {
  const speech = typeof window !== 'undefined' ? window.speechSynthesis : null;
  const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [voices, setVoices] = useState([]);
  const [state, setState] = useState('idle');
  const mic = useRef(null);
  const talking = useRef(null);
  const timer = useRef(0);
  const generation = useRef(0);
  const idle = () => setState('idle');
  function stopVoice() {
    generation.current += 1;
    if (talking.current) {
      talking.current = null;
      speech?.cancel();
    }
    idle();
  }
  function stopMic(accept = false) {
    const current = mic.current;
    clearTimeout(timer.current);
    if (!current) return;
    if (accept) {
      try { current.stop(); } catch { /* Recognition may have ended. */ }
    } else {
      mic.current = null;
      try { current.abort(); } catch { /* Recognition may have ended. */ }
      idle();
    }
  }
  useEffect(() => {
    if (!speech) return;
    const update = () => setVoices(speech.getVoices());
    update();
    speech.addEventListener?.('voiceschanged', update);
    return () => speech.removeEventListener?.('voiceschanged', update);
  }, [speech]);
  useEffect(() => {
    if (enabled) return;
    stopMic();
    stopVoice();
  // Disabling the panel always cancels its own recording and speech.
  }, [enabled]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    mic.current?.abort();
    if (talking.current) speech?.cancel();
  }, [speech]);

  function listen() {
    if (!Recognition) { setNotice('Voice input is unavailable in this browser. You can type your question.'); return; }
    if (mic.current) return;
    stopVoice();
    setNotice('');
    let recognition;
    try {
      recognition = new Recognition();
      recognition.lang = settings.recognitionLocale === 'auto'
        ? recordedLocale[locale] || 'en-IN' : settings.recognitionLocale;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      let final = '';
      let last = '';
      let failed = false;
      mic.current = recognition;
      recognition.onstart = () => {
        if (mic.current === recognition) setState('listening');
      };
      recognition.onresult = event => {
        if (mic.current !== recognition) return;
        final = '';
        let draft = '';
        for (let index = 0; index < event.results.length; index++) {
          const result = event.results[index];
          const chunk = result[0]?.transcript || '';
          if (result.isFinal) final += ' ' + chunk;
          else draft += ' ' + chunk;
        }
        last = (final + draft).trim().slice(0, 800);
        onDraft(last);
      };
      recognition.onerror = event => {
        if (mic.current !== recognition) return;
        failed = true;
        if (event.error !== 'aborted') setNotice(recognitionErrors[event.error] || 'Voice input could not start. You can still type.');
      };
      recognition.onend = () => {
        if (mic.current !== recognition) return;
        mic.current = null;
        clearTimeout(timer.current);
        idle();
        if (final.trim() && settings.autoSend && !failed) onSend(final.trim());
        else if (!last && !failed) setNotice(recognitionErrors['no-speech']);
      };
      recognition.start();
      setState('starting');
      timer.current = setTimeout(() => {
        if (mic.current !== recognition) return;
        failed = true;
        stopMic();
        setNotice(last ? 'Voice input timed out. Review and send the transcript.' : 'The microphone timed out. Try again or type a message.');
      }, 14000);
    } catch {
      mic.current = null;
      idle();
      setNotice('The microphone could not start. Try again or type your question.');
    }
  }

  function speak(parts) {
    if (!speech || typeof SpeechSynthesisUtterance !== 'function') {
      setNotice('Voice output is unavailable in this browser. The full reply is shown in chat.'); return;
    }
    stopMic();
    stopVoice();
    const key = generation.current;
    const speakNext = index => {
      const part = parts[index];
      if (!part || generation.current !== key) return;
      const tag = siaLanguageTag(part.locale).toLowerCase();
      const lang = tag === 'hi-latn' ? 'hi-latn' : tag;
      const voice = selectFemaleVoice(speech.getVoices(), lang, settings.voice);
      if (!voice) {
        setNotice('This device has no female speech voice available right now.');
        speakNext(index + 1);
        return;
      }
      const spoken = prepareSpeechText(part.text, lang);
      if (!spoken) {
        speakNext(index + 1);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(spoken);
      utterance.lang = voice.lang || (lang === 'hi-latn' ? 'en-IN' : lang);
      utterance.voice = voice;
      utterance.pitch = isFemaleVoice(voice) ? 1.04 : 1.16;
      utterance.rate = Math.min(Math.max(Number(settings.rate) || 1, 0.75), 1.35);
      utterance.volume = settings.volume;
      utterance.onstart = () => { if (talking.current === utterance) setState('speaking'); };
      utterance.onpause = () => { if (talking.current === utterance) setState('paused'); };
      utterance.onresume = () => { if (talking.current === utterance) setState('speaking'); };
      utterance.onend = () => {
        if (talking.current !== utterance) return;
        talking.current = null;
        idle();
        speakNext(index + 1);
      };
      utterance.onerror = event => {
        if (talking.current !== utterance) return;
        talking.current = null;
        idle();
        if (event.error !== 'canceled' && event.error !== 'interrupted') setNotice('The browser could not play this reply. The text is still available.');
      };
      talking.current = utterance;
      speech.cancel();
      speech.speak(utterance);
    };
    speakNext(0);
  }
  return { canListen: !!Recognition, canSpeak: !!speech, voices, state, listen, speak, stopMic, stopVoice,
    pause: () => { if (talking.current) { speech.pause(); setState('paused'); } },
    resume: () => { if (talking.current) { speech.resume(); setState('speaking'); } },
  };
}
