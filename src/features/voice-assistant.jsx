import { priceLine } from '../../Shared/pricing.mjs';
import { useEffect,useState } from 'react';
import { AudioLines,Pause,Play,RotateCcw,Square,Volume2,VolumeX } from 'lucide-react';
import { api,price } from '../services/api.js';
import { Dialog,Field } from '../components/ui/index.jsx';
import { useBackgroundMusic } from '../components/customer/background-music.jsx';
import { localName,phrase } from '../utils/kiosk.js';

function describe(context,locale) {
  const t=(a,b)=>phrase(locale,a,b);
  const {product,category,count,store,shopping,ticket}=context;
  if(ticket)return t('Show your request reference at the counter. You can pay the shopkeeper after staff verifies the items.','काउंटर पर अपनी अनुरोध संख्या दिखाएँ। स्टाफ़ सामान की जाँच करने के बाद दुकानदार को भुगतान करें।');
  if (product) {
    const quote=store.experience.prices?priceLine(product,'',1000,0,0,product.pricingDay):null;
    const name=localName(product,locale);
    const cost=quote?price(quote.net,store.currency,locale):null;
    const savings=quote?.savings?t('Original MRP: '+price(quote.original,store.currency,locale)+'. Discount: '+quote.percent+' percent. Saving: '+price(quote.savings,store.currency,locale)+'.','मूल एमआरपी '+price(quote.original,store.currency,locale)+'। '+quote.percent+' प्रतिशत छूट। बचत '+price(quote.savings,store.currency,locale)+'।'):null;
    const available=product.available ? t('Currently available.','अभी उपलब्ध है।') : t('Currently out of stock.','अभी उपलब्ध नहीं है।');
    const variants=product.variants.map(item=>item.name).join(', ');
    return [t(name+'. '+(category ? 'Category: '+localName(category,locale)+'. ' : '')+(cost?'Selling price: '+cost+'.':''),name+'। '+(category ? 'श्रेणी: '+localName(category,locale)+'। ' : '')+(cost?'बिक्री मूल्य: '+cost+'।':'')),savings,available,product.description,variants && t('Options: '+variants+'.','विकल्प: '+variants+'।')].filter(Boolean).join(' ');
  }
  if (shopping && store.experience.mode==='shopping') return t('Your shopping list has '+count+' items. Add the available items to your bag, then generate a shopping request. Show the code to staff at the counter.','आपकी खरीदारी सूची में '+count+' उत्पाद हैं। उपलब्ध उत्पाद बैग में जोड़ें, फिर खरीदारी अनुरोध बनाएं। काउंटर पर स्टाफ़ को कोड दिखाएं।');
  if (category) return t('You are browsing '+category.name+'. Choose a product for the price, available variants and stock.', 'आप '+localName(category,locale)+' देख रहे हैं। दाम, विकल्प और स्टॉक के लिए कोई उत्पाद चुनें।');
  return t('Welcome to '+store.name+'. Browse jewellery, grocery, plastic products and other household essentials. Search for products or open a category to get started.'+(store.experience.mode==='shopping'?' You can send a shopping request to the counter.':''),store.name+' में आपका स्वागत है। यहाँ आभूषण, किराना, प्लास्टिक और घर का सामान देख सकते हैं। कोई श्रेणी चुनें या खोजें।'+(store.experience.mode==='shopping'?' आप काउंटर पर खरीदारी अनुरोध भेज सकते हैं।':''));
}

export function VoiceAssistant({ context,initialLocale,onClose }) {
  const [locale,setLocale]=useState(initialLocale),[rate,setRate]=useState(context.store?.experience.voiceSpeed??1),[muted,setMuted]=useState(false);
  const [state,setState]=useState('idle'),[error,setError]=useState('');
  const setSpeech=useBackgroundMusic()?.setSpeech;
  const speaking=state==='starting'||state==='speaking';
  useEffect(()=>{
    if(!speaking)return;
    setSpeech?.(true);
    return ()=>setSpeech?.(false);
  },[speaking,setSpeech]);
  const [voices,setVoices]=useState(()=>window.speechSynthesis?.getVoices() || []);
  const [names,setNames]=useState([]);
  const speech=window.speechSynthesis;
  const supported=!!speech && typeof window.SpeechSynthesisUtterance==='function';
  const voice=voices.find(item=>item.lang.toLowerCase()===locale+'-in') || voices.find(item=>item.lang.toLowerCase().startsWith(locale));
  const t=(a,b)=>phrase(locale,a,b);
  const summary=describe(context,locale);
  const transcript=names.length ? summary+' '+t('Selected products: ','चुने गए उत्पाद: ')+names.map(product=>localName(product,locale)).join(', ')+'.' : summary;
  useEffect(()=>{
    if (!context.shopping?.length) return;
    const controller=new AbortController();
    const ids=[...new Set(context.shopping.map(item=>item.product))].slice(0,12);
    Promise.all(ids.map(id=>api('/catalog/products/'+id,{signal:controller.signal}).catch(()=>null))).then(items=>{if(!controller.signal.aborted)setNames(items.filter(Boolean));});
    return ()=>controller.abort();
  },[context.shopping]);
  useEffect(()=>{
    const listener=()=>setVoices(speech.getVoices());
    speech?.addEventListener('voiceschanged',listener);
    return ()=>{speech?.removeEventListener('voiceschanged',listener);speech?.cancel();};
  },[speech]);
  const stop=()=>{speech?.cancel();setState('idle');};
  function play() {
    if (!supported || (!voice && locale==='hi') || muted) return;
    speech.cancel();
    const utterance=new window.SpeechSynthesisUtterance(transcript);
    utterance.lang=locale==='hi'?'hi-IN':'en-IN';
    if (voice) utterance.voice=voice;
    utterance.rate=rate;
    utterance.volume=(context.store?.experience.voiceVolume??100)/100;
    utterance.onstart=()=>setState('speaking');
    utterance.onend=()=>setState('idle');
    utterance.onerror=event=>{
      if (event.error==='interrupted' || event.error==='canceled') return;
      setState('idle');setError(t('Speech could not start. Read the transcript below.','आवाज़ शुरू नहीं हुई। नीचे पाठ पढ़ें।'));
    };
    setError('');
    setState('starting');
    try {speech.speak(utterance);} catch {setState('idle');setError(t('Speech could not start.','आवाज़ शुरू नहीं हुई।'));}
  }
  return <Dialog drawer title={t('Voice assistant','आवाज़ सहायक')} onClose={onClose}>
    <div className="grid gap-4">
      <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-tint text-accent"><AudioLines size={23} className={state==='speaking'?'motion-safe:animate-pulse':''}/></span><p aria-live="polite" className="text-sm font-semibold">{state==='speaking'?t('Speaking','बोल रहा है'):state==='paused'?t('Paused','रुका हुआ'):state==='starting'?t('Starting speech','आवाज़ शुरू हो रही है'):t('Ready to read','पढ़ने के लिए तैयार')}</p></div>
      <Field label={t('Voice language','आवाज़ की भाषा')}><select value={locale} onChange={event=>{stop();setLocale(event.target.value);setError('');}}><option value="en">English</option><option value="hi">हिन्दी</option></select></Field>
      <Field label={t('Speech speed','बोलने की गति')+' · '+rate} type="range" min=".65" max="1.45" step=".05" value={rate} onChange={event=>{stop();setRate(Number(event.target.value));}}/>
      <div className="flex flex-wrap gap-2">
        <button className="primary" disabled={!supported || muted || (!voice && locale==='hi')} onClick={play}><Play size={17}/>{t('Play','चलाएं')}</button>
        <button className="secondary" disabled={state!=='speaking'&&state!=='paused'} onClick={()=>{if(state==='paused'){speech.resume();setState('speaking');}else{speech.pause();setState('paused');}}}><Pause size={17}/>{state==='paused'?t('Resume','फिर शुरू करें'):t('Pause','रोकें')}</button>
        <button className="secondary" disabled={state==='idle'} onClick={stop}><Square size={17}/>{t('Stop','बंद करें')}</button>
        <button className="secondary" disabled={!supported || muted || (!voice&&locale==='hi')} onClick={play}><RotateCcw size={17}/>{t('Repeat','दोहराएं')}</button>
        <button className="secondary" aria-pressed={muted} onClick={()=>{stop();setMuted(!muted);}}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>} {muted?t('Unmute','म्यूट हटाएं'):t('Mute','म्यूट')}</button>
      </div>
      {!supported || (!voice&&locale==='hi') ? <p role="status" className="text-sm text-muted">{t('Speech is unavailable for this language on this device. Read the transcript below.','इस डिवाइस पर हिन्दी आवाज़ उपलब्ध नहीं है। नीचे पाठ पढ़ें।')}</p> : error && <p className="form-error" role="alert">{error}</p>}
      <div className="rounded-2xl border border-line bg-soft p-4"><h3 className="mb-2">{t('Transcript','पाठ')}</h3><p className="text-sm leading-relaxed text-muted">{transcript}</p></div>
    </div>
  </Dialog>;
}
