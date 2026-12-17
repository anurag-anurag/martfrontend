import { useEffect,useRef,useState } from 'react';
import { Copy,Info,ScanLine } from 'lucide-react';
import JsBarcode from 'jsbarcode';
import { phrase } from '../../utils/kiosk.js';

const referencePattern=/^[A-Z0-9]{8,32}$/i;
const clearSvg=node=>{while(node.firstChild)node.removeChild(node.firstChild);};

export function BillingPass({orderReference,locale,onCopy,children}) {
  const barcode=useRef(null);
  const [failedReference,setFailedReference]=useState(null);
  const t=(en,hi)=>phrase(locale,en,hi);

  useEffect(()=>{
    const node=barcode.current;
    if(!node)return;
    clearSvg(node);
    try {
      if(!referencePattern.test(orderReference))throw new Error('Invalid billing reference.');
      const moduleWidth=orderReference.length<=14 ? 2 : Math.max(1.05,300/(orderReference.length*11+64));
      JsBarcode(node,orderReference,{
        format:'CODE128',lineColor:'#000000',background:'#ffffff',width:moduleWidth,height:76,
        displayValue:false,margin:0,marginLeft:Math.ceil(moduleWidth*14),marginRight:Math.ceil(moduleWidth*14),
        marginTop:3,marginBottom:3,
      });
    } catch {
      clearSvg(node);
      setFailedReference(orderReference);
    }
    return ()=>clearSvg(node);
  },[orderReference]);

  return <section className="billing-pass" aria-label={t('Billing pass','बिलिंग पास')}>
    <header className="billing-pass-heading">
      <span className="billing-pass-mark" aria-hidden="true"><ScanLine size={18}/></span>
      <div>
        <h3>{t('Billing counter pass','बिलिंग काउंटर पास')}</h3>
        <p>{t('Show this barcode to staff to open your order.','ऑर्डर खोलने के लिए स्टाफ़ को यह बारकोड दिखाएँ।')}</p>
      </div>
    </header>

    {failedReference === orderReference
      ? <p className="billing-pass-barcode-error" role="status">{t('Ask staff to enter the order reference below.','स्टाफ़ से नीचे दिया ऑर्डर संदर्भ दर्ज करने को कहें।')}</p>
      : <div className="billing-pass-barcode-card">
        <div className="billing-pass-barcode-scroll" data-long-code={orderReference.length>18||undefined}>
          <svg ref={barcode} className="billing-pass-barcode" shapeRendering="crispEdges" role="img"
            aria-label={t('CODE 128 barcode for order reference ','ऑर्डर संदर्भ का CODE 128 बारकोड ')+orderReference}/>
        </div>
      </div>}

    <div className="billing-pass-reference">
      <div>
        <span>{t('Order reference','ऑर्डर संदर्भ')}</span>
        <strong dir="ltr">{orderReference}</strong>
      </div>
      <button className="billing-pass-copy print:hidden" type="button" onClick={onCopy} aria-label={t('Copy reference','संदर्भ कॉपी करें')} title={t('Copy reference','संदर्भ कॉपी करें')}>
        <Copy size={15} aria-hidden="true"/>
      </button>
    </div>

    <p className="billing-pass-warning">
      <Info size={15} aria-hidden="true"/>
      <span className="billing-pass-warning-text"><span lang="en">Not for payment</span><span aria-hidden="true">·</span><span lang="hi">भुगतान के लिए नहीं</span></span>
    </p>
    {children && <div className="billing-pass-actions print:hidden">{children}</div>}
  </section>;
}
