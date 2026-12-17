import { useEffect, useRef } from 'react';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';

const topics = [
  {
    id: 'stock', query: 'in-stock products', label: ['Can’t find a product or check its stock?', 'उत्पाद या उसका स्टॉक नहीं मिल रहा?'],
    prompt: ['Which product are you looking for?', 'आप कौन-सा उत्पाद ढूँढ रहे हैं?'],
    choices: [
      ['Search by product name', 'उत्पाद का नाम लिखें'],
    ],
  },
  {
    id: 'makeup', query: 'makeup shades', label: ['Unsure which makeup shade to pick?', 'मेकअप का शेड चुनने में मदद चाहिए?'],
    prompt: ['Which makeup item do you need a shade for?', 'किस मेकअप उत्पाद का शेड देखना है?'],
    choices: [
      ['Lipstick shades', 'लिपस्टिक के शेड', 'lipstick shades'],
      ['Foundation shades', 'फाउंडेशन के शेड', 'foundation shades'],
      ['Nail polish shades', 'नेल पॉलिश के शेड', 'nail polish shades'],
    ],
  },
  {
    id: 'skin', query: 'skin care', label: ['Need help choosing skincare?', 'स्किन केयर चुनने में मदद चाहिए?'],
    prompt: ['What are you looking for?', 'आप क्या ढूँढ रहे हैं?'],
    choices: [
      ['Face wash', 'फेस वॉश', 'in-stock face wash'],
      ['Face cream', 'फेस क्रीम', 'in-stock face cream'],
      ['Sunscreen', 'सनस्क्रीन', 'in-stock sunscreen'],
    ],
  },
  {
    id: 'hair', query: 'hair care', label: ['Need help choosing hair care?', 'हेयर केयर चुनने में मदद चाहिए?'],
    prompt: ['What would you like to see?', 'आप क्या देखना चाहेंगे?'],
    choices: [
      ['Shampoo', 'शैंपू', 'in-stock shampoo'],
      ['Hair oil', 'बालों का तेल', 'in-stock hair oil'],
      ['Conditioner', 'कंडीशनर', 'in-stock conditioner'],
    ],
  },
  {
    id: 'baby', query: 'baby care', label: ['Looking for baby care essentials?', 'बेबी केयर के ज़रूरी सामान चाहिए?'],
    prompt: ['Which baby care item do you need?', 'बेबी केयर का कौन-सा सामान चाहिए?'],
    choices: [
      ['Baby shampoo', 'बेबी शैंपू', 'in-stock baby care shampoo'],
      ['Baby lotion', 'बेबी लोशन', 'in-stock baby lotion'],
      ['Baby soap', 'बेबी साबुन', 'in-stock baby care soap'],
    ],
  },
  {
    id: 'gift', query: 'gift items', label: ['Need an idea for a gift?', 'उपहार के लिए सुझाव चाहिए?'],
    prompt: ['What kind of gift would you like?', 'आप कैसा उपहार ढूँढ रहे हैं?'],
    choices: [
      ['Gifts under ₹300', '₹300 तक के उपहार', 'in-stock gift items under ₹300'],
      ['Perfumes', 'परफ्यूम', 'in-stock perfume'],
      ['Makeup set under ₹500', '₹500 तक का मेकअप सेट', 'makeup kit under ₹500'],
    ],
  },
  {
    id: 'budget', query: 'in-stock products under ₹300', label: ['Shopping on a budget?', 'बजट में खरीदारी करनी है?'],
    prompt: ['Choose a price limit.', 'अपना बजट चुनें।'],
    choices: [
      ['Under ₹100', '₹100 तक', 'in-stock products under ₹100'],
      ['Under ₹500', '₹500 तक', 'in-stock products under ₹500'],
    ],
  },
  {
    id: 'offers', query: 'current in-stock offers', label: ['Want to know what’s on offer?', 'आज के ऑफ़र जानना चाहते हैं?'],
    prompt: ['How would you like to see the offers?', 'आप ऑफ़र कैसे देखना चाहेंगे?'],
    choices: [
      ['Offers under ₹150', '₹150 तक के ऑफ़र', 'current in-stock offers under ₹150'],
      ['Offers under ₹300', '₹300 तक के ऑफ़र', 'current in-stock offers under ₹300'],
    ],
  },
  {
    id: 'checkout', query: 'billing pass', label: ['Need help with your billing pass or bill?', 'बिलिंग पास या बिल में मदद चाहिए?'],
    prompt: ['Where are you stuck?', 'किस चीज़ में मदद चाहिए?'],
    choices: [
      ['Find my previous bills', 'मेरे पुराने बिल देखें', 'my bills'],
      ['How do I pay?', 'भुगतान कैसे करूँ?', 'payment'],
    ],
  },
  {
    id: 'support', query: 'store hours', label: ['Need store hours or help from staff?', 'दुकान का समय या स्टाफ़ की मदद चाहिए?'],
    prompt: ['What would you like to know?', 'आप क्या जानना चाहेंगे?'],
    choices: [
      ['Store address', 'दुकान का पता', 'store address'],
      ['Contact the store', 'दुकान से संपर्क करें', 'store phone'],
    ],
  },
];

export function ShoppingGuide({ active, language, onTopic, onAsk, onType, focusHeading = false }) {
  const hindi = language === 'hi';
  const index = hindi ? 1 : 0;
  const topic = topics.find(item => item.id === active);
  const heading = useRef(null);
  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading]);

  return <section className="sia-guide" aria-labelledby="sia-guide-title" lang={hindi ? 'hi-IN' : 'en-IN'}>
    {topic && <button className="sia-inline sia-guide-back" type="button" onClick={() => onTopic(null)}>
      <ArrowLeft size={15} aria-hidden="true"/> {hindi ? 'सभी सवाल' : 'All questions'}
    </button>}
    <h4 id="sia-guide-title" tabIndex={-1} ref={heading}>{topic?.prompt[index] || (hindi ? 'आपको किस चीज़ में मदद चाहिए?' : 'What do you need help with?')}</h4>
    <ul className="sia-guide-list">
      {topic ? topic.choices.map(choice => <li key={choice[0]}>
        <button type="button" onClick={() => choice[2] ? onAsk(choice[2], choice[index]) : onType()}>
          <span>{choice[index]}</span>
          {choice[2] ? <ChevronRight size={16} aria-hidden="true"/> : <Search size={16} aria-hidden="true"/>}
        </button>
      </li>) : topics.map(item => <li key={item.id}>
        <button type="button" onClick={() => onTopic(item.id, item.query, item.label[index])}>
          <span>{item.label[index]}</span><ChevronRight size={16} aria-hidden="true"/>
        </button>
      </li>)}
    </ul>
  </section>;
}
