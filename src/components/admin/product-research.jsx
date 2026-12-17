import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Search } from 'lucide-react';
import { api } from '../../services/api.js';

export function ProductGoogleSearch({ text }) {
  return text.trim() && <a className="inline-flex min-h-8 items-center gap-1.5 font-medium text-accent underline underline-offset-2"
    href={'https://www.google.com/search?q='+encodeURIComponent(text.trim())} target="_blank" rel="noopener noreferrer">
    Google Search <ExternalLink size={14} aria-hidden="true"/>
  </a>;
}

export function useProductResearch({ enabled, automatic, name, size, brand }) {
  const normalizedName=name.trim();
  const identity=enabled&&normalizedName.length>=8&&normalizedName.split(/\s+/).length>=2
    ? JSON.stringify({name:normalizedName,size,brand})
    : '';
  const [debounced,setDebounced]=useState('');
  useEffect(()=>{
    if(!automatic||!identity||identity===debounced)return;
    const timer=setTimeout(()=>setDebounced(identity),1500);
    return ()=>clearTimeout(timer);
  },[automatic,identity,debounced]);
  const active=Boolean(identity)&&identity===debounced;
  const query=useQuery({
    queryKey:['admin','product-research',identity],
    queryFn:({signal})=>api('/admin/products/research',{method:'POST',signal,body:JSON.parse(identity)}),
    enabled:active,staleTime:300_000,retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,
  });
  return {
    canFetch:Boolean(identity),
    finding:active&&query.isFetching,
    result:active?query.data:null,
    failed:active&&query.isError,
    missingEndpoint:active&&query.error?.status===404,
    fetchDetails:()=>{
      if(!identity)return;
      setDebounced(identity);
      void query.refetch({cancelRefetch:false});
    },
    clearLookup:()=>setDebounced(''),
  };
}

export function ProductNameInput({ canFetch, finding, fetchDetails, ...input }) {
  return <div className="flex min-w-0 items-stretch gap-2">
    <input {...input} className="min-w-0 flex-1"/>
    <button type="button" className="secondary shrink-0 !px-3" aria-label="Fetch product details"
      aria-busy={finding} disabled={!canFetch||finding} onClick={fetchDetails}>
      <Search size={16} aria-hidden="true"/> {finding?'Fetching…':'Fetch'}
    </button>
  </div>;
}

export function ProductResearchStatus({ finding, result, failed, missingEndpoint }) {
  if(finding)return <span role="status">Looking up product details…</span>;
  if(result?.source)return <span role="status">Filled from <a className="text-accent underline" href={result.source.url} target="_blank" rel="noopener noreferrer">{result.source.brand}</a></span>;
  if(missingEndpoint)return <span role="status">The connected backend does not have product lookup yet.</span>;
  if(failed||result?.status==='unavailable'||['unavailable','timeout'].includes(result?.aiStatus))return <span role="status">Lookup temporarily unavailable.</span>;
  if(result?.aiStatus==='quota')return <span role="status">Free lookup quota reached.</span>;
  if(result?.status==='disabled')return <span role="status">Product lookup is disabled on the backend.</span>;
  if(result?.aiStatus==='setup-required')return <span role="status">Product AI setup is incomplete.</span>;
  if(result?.aiStatus==='free-plan-required')return <span role="status">Use a verified free search plan and confirm the unbilled Gemini project.</span>;
  if(result)return <span role="status">Check a source and paste the details into Description.</span>;
  return null;
}

