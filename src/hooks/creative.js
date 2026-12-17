import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';

export function useCreativeStorefront(enabled = true) {
  return useQuery({
    queryKey: ['creative-storefront'], queryFn: ({ signal }) => api('/creative', { signal }),
    enabled, staleTime: 45_000, retry: false, refetchOnWindowFocus: true,
  });
}

export const activeArtwork = artwork => artwork && Date.parse(artwork.endsAt) > Date.now() ? artwork : null;
