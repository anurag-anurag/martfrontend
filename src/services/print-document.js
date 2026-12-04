let closePrint;

export function printDocument(source) {
  if(!source)return;
  closePrint?.();
  const documentCopy=source.cloneNode(true);
  documentCopy.classList.remove('print-area','receipt-preview-hidden');
  documentCopy.querySelectorAll('button').forEach(button=>button.remove());
  const sheet=document.createElement('div');
  sheet.className='print-document';
  sheet.append(documentCopy);
  document.body.append(sheet);
  const remove=()=>{
    window.clearTimeout(timeout);
    window.removeEventListener('afterprint',remove);
    sheet.remove();
    if(closePrint===remove)closePrint=undefined;
  };
  const timeout=window.setTimeout(remove,120000);
  closePrint=remove;
  window.addEventListener('afterprint',remove,{once:true});
  try {window.print();}
  catch(error){remove();throw error;}
}
