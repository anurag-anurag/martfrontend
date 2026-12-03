import { api } from './api.js';
import { normalizeSearch } from './product-search.js';

const left = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const alternate = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const right = left.map(digit=>digit.replace(/[01]/g,bit=>bit==='0'?'1':'0'));
const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

function validGtin(code) {
  const digits=Array.from(code,Number);
  return digits.reduce((sum,value,index)=>sum+value*((digits.length-index)%2===0?3:1),0)%10===0;
}

function decodeRetailBars(bits,half) {
  const middle=3+half*7;
  if(!bits.startsWith('101')||bits.slice(middle,middle+5)!=='01010'||!bits.endsWith('101'))return '';
  let leading='',trailing='',order='';
  for(let index=0;index<half;index++){
    const digit=bits.slice(3+index*7,10+index*7);
    let value=left.indexOf(digit);
    if(value>=0)order+='L';
    else {
      value=alternate.indexOf(digit);
      if(value<0||half===4)return '';
      order+='G';
    }
    leading+=value;
    const tail=right.indexOf(bits.slice(middle+5+index*7,middle+12+index*7));
    if(tail<0)return '';
    trailing+=tail;
  }
  const prefix=half===6?parity.indexOf(order):'';
  const code=prefix+leading+trailing;
  return prefix!==-1&&validGtin(code)?code:'';
}

export function scanRetailBarcode(image) {
  const {width,height,data}=image;
  const seen=new Map();
  for(let slice=1;slice<12;slice++){
    const row=Math.floor(height*slice/12);
    const pixels=Array.from({length:width},(_,x)=>lightness(data,(row*width+x)*4));
    const min=Math.min(...pixels),max=Math.max(...pixels);
    if(max-min<65)continue;
    const runs=[];
    let previous=null;
    for(const pixel of pixels){
      const black=pixel<(max+min)/2;
      if(previous!==black)runs.push({bit:black?'1':'0',size:1});
      else runs.at(-1).size++;
      previous=black;
    }
    const rowCodes=new Set();
    for(let start=1;start<runs.length;start++){
      if(runs[start].bit!=='1')continue;
      for(const [count,modules,half] of [[59,95,6],[43,67,4]]){
        const group=runs.slice(start,start+count);
        if(group.length!==count)continue;
        const module=group.reduce((sum,run)=>sum+run.size,0)/modules;
        if(module<1.25||runs[start-1].size<module*5)continue;
        const encoded=group.map(({size,bit})=>{
          const units=Math.round(size/module);
          return units>=1&&units<=4&&Math.abs(size/module-units)<=.56?bit.repeat(units):'x';
        }).join('');
        if(encoded.length!==modules||encoded.includes('x'))continue;
        const code=decodeRetailBars(encoded,half)||decodeRetailBars([...encoded].reverse().join(''),half);
        if(code)rowCodes.add(code);
      }
    }
    for(const code of rowCodes)seen.set(code,(seen.get(code)||0)+1);
  }
  const ranked=[...seen].sort((a,b)=>b[1]-a[1]);
  return ranked[0]?.[1]>=2&&ranked[0]?.[1]!==ranked[1]?.[1]?ranked[0][0]:'';
}

function lightness(data,offset) {
  const brightness=(data[offset]*.299+data[offset+1]*.587+data[offset+2]*.114);
  const alpha=data[offset+3]/255;
  return Math.round(brightness*alpha+255*(1-alpha));
}

async function detect(Detector,canvas) {
  try { return Detector?await new Detector().detect(canvas):[]; }
  catch { return []; }
}

export async function readPackaging(source,signal) {
  const image=new Image();
  const url=typeof source==='string'?source:URL.createObjectURL(source);
  try {
    image.src=url;
    await image.decode();
    signal?.throwIfAborted();
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height);
    const [codes,text]=await Promise.all([
      detect(window.BarcodeDetector,canvas),
      detect(window.TextDetector,canvas),
    ]);
    signal?.throwIfAborted();
    let barcode=codes.map(row=>row.rawValue).find(value=>/^[\w.-]{4,60}$/.test(value))||scanRetailBarcode(pixels);
    if(!barcode){
      const {default:jsQR}=await import('jsqr');
      const code=jsQR(pixels.data,pixels.width,pixels.height)?.data;
      if(/^\d{8}$|^\d{12,14}$/.test(code||'')&&validGtin(code))barcode=code;
    }
    const raw=text.length?text.map(row=>row.rawValue).join('\n'):(await import('./printed-label.js')).readPrintedLabel(pixels);
    signal?.throwIfAborted();
    return {barcode,raw};
  } finally {
    if(typeof source!=='string')URL.revokeObjectURL(url);
  }
}

const fieldTitles={name:'Product name',brand:'Brand',barcode:'Barcode',category:'Category',subcategory:'Subcategory',mrp:'Printed MRP',description:'Description',tags:'Tags',searchKeywords:'Search keywords'};

export async function packagingSuggestions({raw,barcode},categories,signal) {
  const suggestions=[];
  let match=null;
  const add=(field,value,display=value,source='Packaging text')=>{
    if(value!==''&&value!=null&&!suggestions.some(row=>row.field===field))suggestions.push({field,value,display,source,label:fieldTitles[field]});
  };
  const labelled=(labels,max)=>{
    const match=raw.match(new RegExp('(?:^|\\n)[ \\t]*(?:'+labels+')[ \\t]*[:=-][ \\t]*([^\\r\\n?]{2,'+max+'})(?=\\r?\\n|$)','i'));
    return match?.[1].trim()||'';
  };
  if(barcode){
    add('barcode',barcode,barcode,'Decoded barcode');
    try{
      const row=await api('/admin/products/scan/'+encodeURIComponent(barcode),{signal});
      if(row.barcode===barcode||row.variants?.some(item=>item.barcode===barcode)){
        match=row;
        add('name',row.name,row.name,'Catalogue match');add('brand',row.brand,row.brand,'Catalogue match');
        for(const [field,id] of [['category',row.category],['subcategory',row.subcategory]]){
          const group=categories.find(item=>item._id===id);
          if(group)add(field,id,group.name,'Catalogue match');
        }
        add('description',row.description,row.description,'Catalogue match');
        for(const field of ['tags','searchKeywords']){
          const list=row[field]?.join(', ')||'';
          add(field,list,list,'Catalogue match');
        }
      }
    }catch{signal?.throwIfAborted();}
  }
  add('name',labelled('product(?: name)?|item name',120));
  add('brand',labelled('brand',80));
  add('tags',labelled('tags',200));
  add('searchKeywords',labelled('search keywords|keywords',200));
  const category=categories.find(row=>!row.parent&&normalizeSearch(row.name)===normalizeSearch(labelled('category',80)));
  const categoryId=suggestions.find(item=>item.field==='category')?.value||category?._id;
  if(category)add('category',category._id,category.name);
  const sub=categories.find(row=>row.parent===categoryId&&normalizeSearch(row.name)===normalizeSearch(labelled('subcategory',80)));
  if(sub)add('subcategory',sub._id,sub.name);
  const amount=raw.match(/(?:^|\n)[ \t]*M[ .]*R[ .]*P[ .]*[:=]?[ \t]*(?:₹|INR|RS\.?)?[ \t]*(\d{1,6}(?:\.\d{1,2})?)(?:[ \t]*\/-)?(?:[ \t]+\(?incl(?:usive|\.)?(?:[ \t]+of)?[ \t]+(?:all[ \t]+)?tax(?:es)?\)?)?[ \t]*(?=\r?\n|$)/i);
  if(amount)add('mrp',amount[1]);
  const detail=labelled('description|features',170);
  const printed=raw.match(/\b(?:NET\s*(?:WEIGHT|WT\.?|VOL(?:UME)?\.?|QTY\.?)|PACK\s*OF)\s*[:.=]?\s*\d+(?:\.\d+)?\s*(?:kg|g|ml|l|pieces|pcs|units)\b/i);
  const attributes=['weight','size','color','colour','material','pack quantity'].map(key=>{
    const value=labelled(key,60);
    return value&&key[0].toUpperCase()+key.slice(1)+': '+value;
  }).filter(Boolean);
  add('description',[detail,printed?.[0],...attributes].filter(Boolean).join('\n'));
  return {suggestions:match?suggestions.filter(row=>row.field!=='barcode'):suggestions,match};
}
