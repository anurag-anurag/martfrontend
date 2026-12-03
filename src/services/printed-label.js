// Restricted fallback for clear, horizontal printed labels. Native OCR is preferred.
const columns=12, rows=16;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789:.-/₹%';
let templates;

function runs(length, active) {
  const result=[];
  let begin=-1;
  for(let index=0;index<=length;index++){
    if(index<length&&active(index)){if(begin<0)begin=index;}
    else if(begin>=0){result.push([begin,index]);begin=-1;}
  }
  return result;
}

function glyph(mask,width,x1,x2,y1,y2) {
  let top=y2,bottom=y1;
  for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
    if(mask[y*width+x]){top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
  }
  if(bottom<=top)return null;
  const w=x2-x1,h=bottom-top,bits=new Uint8Array(columns*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
    bits[y*columns+x]=mask[(top+Math.floor((y+.5)*h/rows))*width+x1+Math.floor((x+.5)*w/columns)];
  }
  return {bits,aspect:w/h,height:h};
}

function fontTemplates() {
  if(templates)return templates;
  const canvas=document.createElement('canvas');
  canvas.width=72;canvas.height=78;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  const result=[];
  for(const font of ['Arial','Segoe UI','Georgia']){
    for(const weight of [400,700]){
      context.font=weight+' 53px "'+font+'"';
      for(const label of alphabet){
        context.clearRect(0,0,72,78);
        context.fillText(label,6,60);
        const mask=Uint8Array.from(context.getImageData(0,0,72,78).data.filter((_,index)=>index%4===3),value=>Number(value>110));
        const times=runs(72,x=>{for(let y=0;y<78;y++)if(mask[y*72+x])return true;return false;});
        if(times.length){
          const value=glyph(mask,72,times[0][0],times.at(-1)[1],0,78);
          if(value)result.push({label,...value});
        }
      }
    }
  }
  templates=result;
  return templates;
}

function identify(mark,lineHeight,mode) {
  if(!mark)return {value:'?',score:1};
  if(mark.height/lineHeight<.24&&mark.aspect>=.5)return {value:'.',score:0};
  let best='?',score=Infinity;
  for(const sample of fontTemplates()){
    if(mode==='number'&&!/[\d.:₹-]/.test(sample.label))continue;
    if(mode==='uppercase'&&/[a-z]/.test(sample.label))continue;
    if(Math.abs(mark.height/lineHeight-sample.height/40)>.45)continue;
    const shape=Math.abs(Math.log((mark.aspect+.05)/(sample.aspect+.05)))*.09;
    if(shape>=score)continue;
    let different=0;
    for(let i=0;i<mark.bits.length;i++)different+=Number(mark.bits[i]!==sample.bits[i]);
    const distance=different/mark.bits.length+shape;
    if(distance<score){best=sample.label;score=distance;}
  }
  return {value:score<.24?best:'?',score};
}

function readLine(mask,width,top,bottom) {
  const counts=Array.from({length:width},(_,x)=>{
    let ink=0;
    for(let y=top;y<bottom;y++)ink+=mask[y*width+x];
    return ink;
  });
  const spans=runs(width,x=>counts[x]>0);
  const height=bottom-top;
  let previous=0,text='';
  for(const [start,end] of spans.slice(0,140)){
    const number=/^M[ .]*R[ .]*P[ .]*[:=]/i.test(text);
    const uppercase=/^[A-Z][A-Z ]*:[ A-Z0-9.-]*$/.test(text);
    const mode=number?'number':uppercase?'uppercase':'';
    const classify=(first,last)=>identify(glyph(mask,width,first,last,top,bottom),height,mode);
    let best=classify(start,end);
    if(best.score>.13&&end-start>height*.7){
      for(let split=start+Math.ceil(height*.17);split<end-Math.ceil(height*.17);split++){
        if(counts[split]>3||counts[split]>counts[split-1]&&counts[split]>counts[split+1])continue;
        const left=classify(start,split),right=classify(split,end);
        const score=(left.score+right.score)/2+.04;
        if(left.value!=='?'&&right.value!=='?'&&score<best.score)best={value:left.value+right.value,score};
      }
    }
    if(text&&start-previous>height*(number?.40:.25))text+=' ';
    text+=best.value;
    previous=end;
  }
  return text.trim();
}

export function readPrintedLabel({data,width,height}) {
  const gray=new Uint8Array(width*height);
  const histogram=new Uint32Array(256);
  for(let index=0;index<gray.length;index++){
    const offset=index*4,alpha=data[offset+3]/255;
    const value=Math.round((data[offset]*.299+data[offset+1]*.587+data[offset+2]*.114)*alpha+255*(1-alpha));
    gray[index]=value;histogram[value]++;
  }
  const percentile=portion=>{
    let total=0;
    for(let value=0;value<256;value++){
      total+=histogram[value];
      if(total>=gray.length*portion)return value;
    }
    return 255;
  };
  const low=percentile(.015), high=percentile(.985);
  if(high-low<75)return '';
  const threshold=(low+high)/2;
  const dark=percentile(.5)>threshold;
  const mask=Uint8Array.from(gray,value=>Number(dark?value<threshold:value>threshold));
  const lines=runs(height,y=>{
    let ink=0;
    for(let x=0;x<width;x++)ink+=mask[y*width+x];
    return ink>=2;
  }).filter(([start,end])=>end-start>=9&&end-start<=Math.min(175,height*.55));
  return lines.slice(0,20).map(([top,bottom])=>readLine(mask,width,top,bottom)).filter(line=>line.length>=3).join('\n');
}
