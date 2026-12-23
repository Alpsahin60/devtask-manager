import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '@/hooks/useAuth';
import { ToastProvider } from '@/hooks/useToast';
import { THEME_SCRIPT } from '@/lib/themeScript';

const sans = localFont({
  src: './fonts/SofiaSansSemiCondensed.woff2',
  weight: '100 900',
  variable: '--font-sans',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: 'DevTask Manager', template: '%s – DevTask Manager' },
  description: 'Aufgabenboard mit Sprints, Standup und Retro für die eigene Arbeit.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script sets data-theme before React takes over.
    <html lang="de-CH" className={sans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
