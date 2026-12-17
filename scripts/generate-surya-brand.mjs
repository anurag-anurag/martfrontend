import { writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { URL,fileURLToPath } from 'node:url';
import sharp from 'sharp';

const assets=new URL('../public/media/',import.meta.url);
const centerRay='M30.8 20.2 30.3 11a1.7 1.7 0 0 1 3.4 0l-.5 9.2a1.2 1.2 0 0 1-2.4 0Z';
const rays='M23.7 22.3 18.5 15.8a1.65 1.65 0 0 1 2.7-1.9l4.2 7.2a1.05 1.05 0 0 1-1.7 1.2Z'+
  'm-7.7 5.6-7.7-4.5a1.65 1.65 0 0 1 1.9-2.7l6.9 5.5a1.05 1.05 0 0 1-1.1 1.7Z'+
  'm-4.2 7.8-7.4-.8a1.55 1.55 0 0 1 .7-3l7.1 2a.95.95 0 0 1-.4 1.8Z';
const disc='M13.7 40.2a18.3 18.3 0 0 1 36.6 0Q32 36.6 13.7 40.2Z';
const horizons='M2.5 44.1Q32 32 61.5 44.1a.6.6 0 0 1-.3 1.1Q32 39.8 2.8 45.2a.6.6 0 0 1-.3-1.1Z'+
  'M10.5 48.6Q32 41.5 53.5 48.6a.5.5 0 0 1-.3 1Q32 46 10.8 49.6a.5.5 0 0 1-.3-1Z'+
  'M20.5 52h23a.65.65 0 0 1 0 1.3h-23a.65.65 0 0 1 0-1.3Z';
const mark=({top,bottom,edge})=>`<defs><linearGradient id="gold" x2="0%" y2="100%"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><g fill="url(#gold)" stroke="${edge}" stroke-width=".32" stroke-linejoin="round"><path d="${disc}"/><path d="${horizons}"/><path d="${centerRay}${rays}"/><path d="${rays}" transform="translate(64) scale(-1 1)"/></g>`;
const light={top:'#faca59',bottom:'#b57617',edge:'#885410',text:'#202124'};
const dark={top:'#ffe3a0',bottom:'#dfa536',edge:'#f5c868',text:'#f4f5f7'};
const mono={top:'#211d18',bottom:'#211d18',edge:'#211d18'};
const svg=(name,body,viewBox='0 0 64 64')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${name}">${body}</svg>\n`;
const write=(name,content)=>writeFile(new URL(name,assets),content);
const full=theme=>svg('Surya General Store',
  mark(theme)+`<text x="77" y="31" fill="${theme.text}" font-family="Segoe UI,system-ui,sans-serif" font-size="29" font-weight="650" letter-spacing="-.6">Surya</text><text x="79" y="47" fill="${theme.text}" font-family="Segoe UI,system-ui,sans-serif" font-size="9" font-weight="650" letter-spacing="2.2">GENERAL STORE</text>`,
  '0 0 189 64');
const compact=svg('Surya sun',mark(light));
await Promise.all([
  write('surya-sun.svg',compact),write('surya-sun-dark.svg',svg('Surya sun',mark(dark))),
  write('surya-sun-print.svg',svg('Surya sun',mark(mono))),
  write('surya-wordmark.svg',full(light)),write('surya-wordmark-dark.svg',full(dark)),
  ...[16,32,192,512].map(size=>sharp(Buffer.from(compact)).resize(size,size).png().toFile(fileURLToPath(new URL('surya-icon-'+size+'.png',assets)))),
]);
