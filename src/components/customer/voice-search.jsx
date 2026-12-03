import { useEffect,useRef,useState } from 'react';
import { Mic,MicOff } from 'lucide-react';
import { message } from '../../store/kiosk.js';
import { phrase } from '../../utils/kiosk.js';

export function spokenTerms(raw) {
  return raw.toLowerCase().replace(/\b(please|show me|show|dikhao|dikhaiye|kitne ka hai|kitna hai|ka samaan|ki|ka|ke)\b/gu,' ')
    .replace(/दिखाओ|दिखाइए|कितने का है|कितना है|का सामान/gu,' ')
    .replace(/बाल्टी|\bbalti\b/gu,'bucket').replace(/चावल|\bchawal\b/gu,'rice').replace(/\s+/g,' ').trim();
}
export function classifySpokenTerms(term,categories) {
  const choices=categories.flatMap(category=>{
    const english=category.name.toLowerCase();
    const hindi=category.nameHi?.toLowerCase();
    const short=english.endsWith(' products')?english.slice(0,-9):null;
    return [english,hindi,short].filter(Boolean).map(alias=>({alias,category}));
  }).sort((a,b)=>b.alias.length-a.alias.length);
  const match=choices.find(({alias})=>term===alias || term.startsWith(alias+' '));
  return match ? {group:match.category,query:term.slice(match.alias.length).trim()} : {group:null,query:term};
}
export function VoiceSearch({ locale,onResult }) {
  const recognition=useRef(null);
  const [listening,setListening]=useState(false);
  const t=(a,b)=>phrase(locale,a,b);
  useEffect(()=>()=>{recognition.current?.abort();},[]);
  const activate=()=>{
    if (listening) {recognition.current?.stop();return;}
    const Speech=window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {message(t('Voice search is unavailable here. Type in the search field instead.','वॉइस खोज उपलब्ध नहीं है। खोज में टाइप करें।'),'error');return;}
    const next=new Speech();
    recognition.current=next;
    next.lang=locale==='hi'?'hi-IN':'en-IN';
    next.onstart=()=>setListening(true);
    next.onend=()=>{setListening(false);recognition.current=null;};
    next.onresult=event=>onResult(spokenTerms(event.results[0][0].transcript));
    next.onerror=event=>{
      if (event.error==='aborted') return;
      setListening(false);
      message(t(event.error==='not-allowed'?'Allow microphone access or type your search.':'Voice search could not hear a query. Try typing it.','वॉइस खोज नहीं हो सकी। माइक्रोफ़ोन की अनुमति दें या टाइप करें।'),'error');
    };
    try {next.start();} catch {message(t('Voice search is unavailable here.','वॉइस खोज उपलब्ध नहीं है।'),'error');}
  };
  return <button type="button" aria-label={listening?t('Stop listening','सुनना बंद करें'):t('Voice search','बोलकर खोजें')} aria-pressed={listening} onClick={activate}>
    {listening?<MicOff size={18} className="text-danger motion-safe:animate-pulse"/>:<Mic size={18}/>}
    {listening && <span className="sr-only" role="status">{t('Listening','सुन रहा है')}</span>}
  </button>;
}
