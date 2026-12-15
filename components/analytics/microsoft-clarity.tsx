'use client';

import Script from 'next/script';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Microsoft Clarity: session recordings and heatmaps of how shoppers move
// through the site. Set NEXT_PUBLIC_CLARITY_PROJECT_ID in Amplify to turn it on;
// without it nothing loads.
//
// Admin and account pages are not recorded: they show customers' names, phone
// numbers and addresses, and staff sessions would skew the shopper data.
const CLARITY_PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
const UNTRACKED_PREFIXES = ['/admin', '/account'];

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
  }
}

function isTracked(pathname: string | null) {
  if (!pathname) return true;
  return !UNTRACKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function MicrosoftClarity() {
  const pathname = usePathname();
  const tracked = isTracked(pathname);

  // Client-side navigation keeps the same Clarity session, so pause it while a
  // visitor is on an untracked page and resume when they come back.
  useEffect(() => {
    if (!CLARITY_PROJECT_ID || typeof window.clarity !== 'function') return;
    window.clarity(tracked ? 'start' : 'stop');
  }, [tracked]);

  if (!CLARITY_PROJECT_ID || !/^[a-z0-9]+$/i.test(CLARITY_PROJECT_ID)) return null;
  // Once loaded, the script stays loaded (next/script dedupes by id); the effect above pauses/resumes it.
  if (!tracked) return null;

  return (
    <Script id="microsoft-clarity" strategy="afterInteractive">
      {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "${CLARITY_PROJECT_ID}");`}
    </Script>
  );
}
