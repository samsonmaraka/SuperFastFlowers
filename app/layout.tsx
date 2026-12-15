import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { getPublicSiteUrl } from '@/lib/site-url';
import { AuthSessionProvider } from '@/components/auth-session-provider';
import { MicrosoftClarity } from '@/components/analytics/microsoft-clarity';

export const metadata: Metadata = {
  metadataBase: new URL(getPublicSiteUrl()),
  applicationName: 'Sendagift UG',
  title: {
    default: 'Sendagift UG | Send Gifts in Uganda',
    template: '%s | Sendagift UG'
  },
  description: 'Sendagift UG helps you send a gift in Uganda, including cakes, flowers, cupcakes, hampers, and thoughtful gifts for birthdays, baby showers, congratulations, and special occasions.',
  alternates: {
    canonical: '/'
  },
  openGraph: {
    title: 'Sendagift UG',
    description: 'Sendagift UG helps you send a gift in Uganda, including cakes, flowers, cupcakes, hampers, and thoughtful gifts for birthdays, baby showers, congratulations, and special occasions.',
    url: '/',
    siteName: 'Sendagift UG',
    type: 'website'
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' }
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/apple-touch-icon.png', type: 'image/png', sizes: '192x192' }
    ]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Google tag (gtag.js) */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-97C0H4YBF1"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());

              gtag('config', 'G-97C0H4YBF1');
            `
          }}
        />
      </head>
      <body>
        <AuthSessionProvider>
          <Navbar />
          <main className="min-h-[80vh]">{children}</main>
          <Footer />
        </AuthSessionProvider>
        <MicrosoftClarity />
      </body>
    </html>
  );
}
