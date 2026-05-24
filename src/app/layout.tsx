import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import PWARegister from '@/components/PWARegister';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Configure SEO and PWA details in British English styling (Renamed to Finances)
export const metadata: Metadata = {
  title: 'Finances',
  description: 'An editorial, highly sophisticated Progressive Web App for personal finance tracking.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Finances',
  },
};

// Optimise viewport settings specifically for iPhone and M4 devices
export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover', // Ensures the app flows beneath the iPhone notch
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-black text-[#f5f5f7] selection:bg-accent selection:text-black select-none">
        <PWARegister />
        {children}
      </body>
    </html>
  );
}
