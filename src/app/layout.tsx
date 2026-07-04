
import type { Metadata } from 'next';
import { Toaster } from '@/components/ui/toaster';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import './globals.css';
import Link from 'next/link';
import { Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { SplashScreen } from '@/components/common/splash-screen';

/**
 * ROOT LAYOUT
 * Provides the global structure, including the Header, Footer, and Firebase Providers.
 */

export const metadata: Metadata = {
  title: 'Houses Hub',
  description: 'Your one-stop platform for property rentals and sales in Andhra Pradesh.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:ital,wght@0,400;0,700;1,400;1,700&family=Space+Grotesk:wght@300..700&family=Montserrat:wght@700&family=Playfair+Display:ital,wght@1,500&display=swap" rel="stylesheet" />
        {/* Leaflet CSS for Map Instance */}
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossOrigin="" />
      </head>
      <body className="font-body antialiased">
        {/* Animated Splash Screen on first load - consolidated path */}
        <SplashScreen />
        
        <FirebaseClientProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-grow">{children}</main>
            <Footer />
          </div>
          
          {/* Quick Floating Home Button */}
          <Button asChild className="fixed bottom-4 left-4 z-50 h-12 w-12 rounded-full shadow-lg" size="icon" variant="default">
            <Link href="/">
              <Home className="h-6 w-6" />
              <span className="sr-only">Home</span>
            </Link>
          </Button>
          
          <Toaster />
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
