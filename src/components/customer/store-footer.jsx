import { useState } from 'react';
import { motion,useReducedMotion } from 'framer-motion';
import { ArrowUp,ArrowUpRight,Clock,Code2,Mail,MapPin,MessageCircle,Phone } from 'lucide-react';
import { Brand,Dialog,Select } from '../ui/index.jsx';
import { localName,phrase } from '../../utils/kiosk.js';
import { SmartphoneDownloadIcon, getAppDownloadLabel } from './download-app-ui.jsx';

const titles={faq:['Frequently asked questions','अक्सर पूछे जाने वाले प्रश्न'],privacy:['Privacy policy','गोपनीयता नीति'],terms:['Terms and conditions','नियम और शर्तें'],
  returns:['Return and refund policy','वापसी और धनवापसी नीति'],support:['Help and support','सहायता'],guide:['Shopping guide','खरीदारी गाइड']};
const socialNames={instagram:'Instagram',facebook:'Facebook',github:'GitHub',linkedin:'LinkedIn'};
const safe=value=>{try{return new URL(value).protocol==='https:'?value:'';}catch{return '';}};
const digits=value=>value?.replace(/[^+0-9]/g,'')||'';
function External({href,children}) {
  const link=safe(href);
  return link?<a href={link} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={13} aria-hidden="true"/></a>:null;
}
function Social({links={}}) {
  return Object.keys(socialNames).map(key=><External href={links[key]} key={key}>{socialNames[key]}</External>);
}
export function StoreFooter({settings,categories=[],locale='en',canBrowse=true,hasOffers,onNavigate,onCategory,onDialog,preview=false,compact=false,info,onInfo,quality=null}) {
  const appDownloadLabel=getAppDownloadLabel(locale, compact ? phrase(locale,'Download Android App','एंड्रॉइड ऐप डाउनलोड करें') : undefined);
  const [localDialog,setLocalDialog]=useState('');
  const dialog=info??localDialog;
  const setDialog=onInfo||setLocalDialog;
  const reduced=useReducedMotion();
  const data=settings.branding||{storeName:settings.name,storeLogo:settings.logo,showFooter:true,animateFooter:true,showDeveloper:true,
    developerName:"Anurag Code's",tagline:'Discover more. Shop smarter.',description:'Your everyday shopping, reimagined with technology.'};
  if(!data.showFooter&&!preview)return null;
  const t=(a,b)=>phrase(locale,a,b);
  const animation=settings.experience.animations&&data.animateFooter&&!reduced&&!preview;
  const shopping=settings.experience.mode==='shopping'&&settings.experience.shoppingBag;
  const categoriesShown=categories.filter(row=>!row.parent);
  const move=name=>preview?undefined:onNavigate?.(name);
  const quick=[['home',t('Home','मुख्य पृष्ठ')],['categories',t('Categories','श्रेणियाँ')],['products',t('Products','उत्पाद')],...(hasOffers?[['offers',t('Offers and deals','ऑफ़र और सौदे')]]:[])];
  const desktopLinks=Object.entries(data.policies||{}).filter(([,value])=>value);
  const developerDetails=data.developerEmail||safe(data.portfolio)||Object.values(data.developerSocial||{}).some(safe);
  const phone=digits(data.phone),whatsapp=digits(data.whatsapp).replace('+','');
  const reachable=phone||whatsapp||data.email||data.address||data.opens||data.closes||data.closedDay||safe(data.maps)||Object.values(data.storeSocial||{}).some(safe);
  const sectionProps=index=>animation?{initial:{opacity:0,y:12},whileInView:{opacity:1,y:0},viewport:{once:true,amount:.18},transition:{delay:index*.065,duration:.33}}:{};
  const heading=group=>t(...group);
  return <footer className={'store-footer'+(compact?' store-footer-compact':'')} id="store-footer" inert={preview}>
    <div className="shell">
      <div className="footer-content">
        <motion.div {...sectionProps(0)} className="footer-brand">
          <Brand name={data.storeName} logo={data.storeLogo}/>{data.tagline&&<p className="footer-tagline">{data.tagline}</p>}
          {data.description&&<p className="text-sm leading-relaxed text-muted">{data.description}</p>}
        </motion.div>
        {!compact&&<motion.nav {...sectionProps(1)} className="footer-list footer-navigation" aria-label={t('Quick links','त्वरित लिंक')}>
          <h2>{t('Explore','देखें')}</h2><div className="footer-link-grid">
          {canBrowse&&quick.map(([key,label])=>preview?<a key={key} href={key==='home'?'/':'/#'+key}>{label}</a>:<button type="button" key={key} onClick={()=>move(key)}>{label}</button>)}
          {canBrowse&&!preview&&<>{settings.experience.favourites&&<button type="button" onClick={()=>onDialog('favourites')}>{t('Favourites','पसंदीदा')}</button>}
            {settings.experience.recentlyViewed&&<button type="button" onClick={()=>onDialog('recentlyViewed')}>{t('Recently viewed','हाल ही में देखे गए')}</button>}
            {shopping&&<><button type="button" onClick={()=>onDialog('cart')}>{t('Shopping bag','खरीदारी बैग')}</button><button type="button" onClick={()=>onDialog('shoppingList')}>{t('Shopping list','खरीदारी सूची')}</button></>}
            {appDownloadLabel&&<button type="button" className="inline-flex items-center gap-1.5" onClick={()=>onDialog('downloadApp')}><SmartphoneDownloadIcon size={14}/>{appDownloadLabel}</button>}
            {settings.experience.fullscreen&&document.fullscreenEnabled&&<button type="button" onClick={()=>onDialog('fullscreen')}>{t('Fullscreen','पूर्ण स्क्रीन')}</button>}</>}
          </div>
        </motion.nav>}
        {!compact&&canBrowse&&categoriesShown.length>0&&<motion.nav {...sectionProps(2)} className="footer-list footer-navigation" aria-label={t('Product categories','उत्पाद श्रेणियाँ')}>
          <h2>{t('Categories','श्रेणियाँ')}</h2><div className="footer-link-grid">
          {categoriesShown.map(row=>preview?<a key={row._id} href="/#categories">{localName(row,locale)}</a>:<button type="button" key={row._id} onClick={()=>onCategory(row._id)}>{localName(row,locale)}</button>)}</div>
        </motion.nav>}
        {compact ? (
          <div className="mobile-footer-sections">
            {reachable && (
              <motion.div {...sectionProps(1)} className="mobile-footer-card">
                <div className="mobile-footer-meta">
                  {(data.opens || data.closes) && (
                    <span className="mobile-footer-pill">
                      <Clock size={13} aria-hidden="true" />
                      {data.opens && !data.closes
                        ? `${t('Opens', 'खुलने का समय')} ${data.opens}`
                        : [data.opens, data.closes].filter(Boolean).join(' – ')}
                    </span>
                  )}
                  {data.closedDay && (
                    <span className="mobile-footer-pill">
                      {t('Closed on', 'बंद रहता है')} {data.closedDay}
                    </span>
                  )}
                </div>
                {data.address && (
                  <p className="mobile-footer-address">
                    <MapPin size={14} aria-hidden="true" />
                    <span>{data.address}</span>
                  </p>
                )}
                {(phone || whatsapp || data.email || safe(data.maps)) && (
                  <div className="mobile-footer-chips">
                    {phone && <a href={'tel:' + phone}><Phone size={14} />{t('Call', 'कॉल')}{data.phone ? ` · ${data.phone}` : ''}</a>}
                    {whatsapp && <External href={'https://wa.me/' + whatsapp}><MessageCircle size={14} />WhatsApp</External>}
                    {data.email && <a href={'mailto:' + data.email}><Mail size={14} />{t('Email', 'ईमेल')}</a>}
                    <External href={data.maps}>{t('Directions', 'दिशा')}</External>
                  </div>
                )}
              </motion.div>
            )}
            {appDownloadLabel && !preview && (
              <motion.div {...sectionProps(2)} className="mobile-footer-links">
                <button type="button" onClick={() => onDialog?.('downloadApp')}>
                  <span className="inline-flex items-center gap-2">
                    <SmartphoneDownloadIcon size={15} />
                    {appDownloadLabel}
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </motion.div>
            )}
            {desktopLinks.length > 0 && (
              <motion.div {...sectionProps(2)} className="mobile-footer-links">
                {desktopLinks.map(([key]) => (
                  <button type="button" key={key} onClick={() => setDialog(key)}>
                    <span>{heading(titles[key])}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </motion.div>
            )}
          </div>
        ) : (
          <motion.div {...sectionProps(3)} className="footer-list footer-contact">
            {reachable&&<div className="footer-list"><h2>{t('Contact us','संपर्क करें')}</h2>
              {data.address&&<p className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0"/>{data.address}</p>}
              {phone&&<a href={'tel:'+phone}><Phone size={15}/>{data.phone}</a>}
              {whatsapp&&<External href={'https://wa.me/'+whatsapp}><MessageCircle size={15}/>WhatsApp</External>}
              {data.email&&<a href={'mailto:'+data.email}><Mail size={15}/>{data.email}</a>}
              {(data.opens||data.closes)&&<p className="flex gap-2"><Clock size={15}/>{[data.opens,data.closes].filter(Boolean).join(' – ')}</p>}
              {data.closedDay&&<p>{t('Closed on','बंद रहता है')} {data.closedDay}</p>}
              <External href={data.maps}>{t('Get directions','दिशा देखें')}</External><Social links={data.storeSocial}/>
            </div>}
            <h2 className={reachable?'mt-2':''}>{t('Customer support','ग्राहक सहायता')}</h2>
            {desktopLinks.map(([key])=><button type="button" key={key} onClick={()=>setDialog(key)}>{heading(titles[key])}</button>)}
            <button type="button" onClick={()=>setDialog('guide')}>{heading(titles.guide)}</button>
          </motion.div>
        )}
      </div>
      <div className="footer-bottom">
        <div className="footer-bottom-meta">
          <small>© {new Date().getFullYear()} {data.storeName}. {t('All rights reserved.','सर्वाधिकार सुरक्षित।')}</small>
          {data.showDeveloper&&<motion.div {...sectionProps(1)} className="developer-brand">
            {data.developerLogo?<img src={data.developerLogo} alt="" className="size-8 rounded-lg object-contain"/>:<Code2 size={20} aria-hidden="true"/>}
            <span><small>Designed &amp; Developed by</small>{developerDetails?<button type="button" onClick={()=>setDialog('developer')}>{data.developerName}</button>:<strong>{data.developerName}</strong>}</span>
          </motion.div>}
        </div>
        {!preview&&<div className="footer-bottom-controls">
          {!compact&&quality&&<label className="footer-motion-select">
            <span>{t('Effects','एनीमेशन')}</span>
            <Select aria-label={t('Animation quality','एनीमेशन गुणवत्ता')} value={quality.preference} onChange={event=>quality.setPreference(event.target.value)}>
              <option value="ultra">{t('Ultra','अल्ट्रा')}</option>
              <option value="high">{t('High','उच्च')}</option>
              <option value="balanced">{t('Balanced','संतुलित')}</option>
              <option value="low">{t('Low','कम')}</option>
              <option value="disabled">{t('Disabled','बंद')}</option>
            </Select>
          </label>}
          <motion.button type="button" className="secondary footer-back-top" aria-label={t('Back to top','ऊपर जाएँ')}
            whileHover={animation?{y:-3}:undefined} onClick={()=>window.scrollTo({top:0,behavior:reduced?'instant':'smooth'})}>
            <ArrowUp size={15} aria-hidden="true"/><span>{t('Back to top','ऊपर जाएँ')}</span>
          </motion.button>
        </div>}
      </div>
    </div>
    {dialog&&<Dialog title={dialog==='developer'?data.developerName:heading(titles[dialog])} onClose={()=>setDialog('')}>
      {dialog==='developer'?<div className="footer-list">{data.developerEmail&&<a href={'mailto:'+data.developerEmail}><Mail size={16}/>{data.developerEmail}</a>}
        <External href={data.portfolio}>Portfolio</External><Social links={data.developerSocial}/></div>:
        <p className="whitespace-pre-line text-sm leading-relaxed">{dialog==='guide'?(shopping?t('Browse products, add your selections to the bag and take the request reference to the counter. Staff will record payment there.','उत्पाद देखें, सामान बैग में डालें और अनुरोध संख्या काउंटर पर दिखाएँ। स्टाफ़ वहाँ भुगतान दर्ज करेगा।'):t('Browse categories, search for products and ask staff about items at the counter.','श्रेणियाँ देखें, उत्पाद खोजें और काउंटर पर स्टाफ़ से पूछें।')):data.policies[dialog]}</p>}
    </Dialog>}
  </footer>;
}

