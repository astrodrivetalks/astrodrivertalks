import type { Metadata } from 'next';
import { Archivo, Exo_2, Inter } from 'next/font/google';
import { DevApiLog } from '@/components/dev/dev-api-log';
import { SessionProvider } from '@/components/session/session-provider';
import './globals.css';

const exo2 = Exo_2({ variable: '--font-exo2', subsets: ['latin'], weight: ['500', '600', '700', '800'] });
const archivo = Archivo({ variable: '--font-archivo', subsets: ['latin'] });
const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Astro Drive Talks', template: '%s · Astro Drive Talks' },
  description: 'Talk to trusted astrologers. Horoscope, Kundli and consultations in Tamil and English.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${exo2.variable} ${archivo.variable} ${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <SessionProvider>{children}</SessionProvider>
        {process.env.NODE_ENV === 'development' && <DevApiLog />}
      </body>
    </html>
  );
}
