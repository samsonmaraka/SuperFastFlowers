'use client';

import { useEffect } from 'react';
import { normalizeSearchTerm, trackSiteSearch } from '@/lib/analytics';

const LAST_SEARCH_KEY = 'ga-last-search';

// Reports what shoppers type into the header search box (which submits to /?q=...).
// A refresh, the back button or clicking a category chip keeps ?q= in the URL; those
// re-renders are not new searches, so the same term is only sent once in a row per tab.
export function TrackSiteSearch({ query, resultsCount, category }: { query: string; resultsCount: number; category?: string }) {
  useEffect(() => {
    const term = normalizeSearchTerm(query);
    if (!term) return;

    try {
      if (window.sessionStorage.getItem(LAST_SEARCH_KEY) === term) return;
      window.sessionStorage.setItem(LAST_SEARCH_KEY, term);
    } catch {
      // Storage blocked: still send the search.
    }

    trackSiteSearch(term, { resultsCount, category });
  }, [query, resultsCount, category]);

  return null;
}
