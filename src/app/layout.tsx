
import type { Metadata, Viewport } from 'next';
import { Toaster } from '@/components/ui/toaster';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { MobileBottomNav } from '@/components/layout/mobile-nav';
import './globals.css';
import Link from 'next/link';
import { AuthProvider } from '@/auth/auth-context';
import { SplashScreen } from '@/components/common/splash-screen';
import { WelcomeOnboardingModal } from '@/components/common/welcome-onboarding-modal';
import { AuthGuard } from '@/components/auth/auth-guard';
import { FirebaseClientProvider } from '@/firebase';
import { ApPincodeSearch } from '@/components/map/ap-pincode-search';

/**
 * ROOT LAYOUT
 * Provides the global structure, including the Header, Footer, and Firebase Providers.
 */

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0a0a0a',
};

export const metadata: Metadata = {
  title: 'Houses Hub',
  description: 'Your one-stop platform for property rentals and sales in Andhra Pradesh.',
  icons: {
    icon: '/icon.png',
    shortcut: '/icon.png',
    apple: '/apple-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" href="/icon.png" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:ital,wght@0,400;0,700;1,400;1,700&family=Space+Grotesk:wght@300..700&family=Montserrat:wght@700&family=Playfair+Display:ital,wght@1,500&display=swap" rel="stylesheet" />
        {/* Leaflet CSS for Map Instance */}
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossOrigin="" />
      </head>
      <body className="font-body antialiased selection:bg-primary/30">
        {/* Animated Splash Screen on first load - consolidated path */}
        <SplashScreen />
        
        <FirebaseClientProvider>
          <AuthProvider>
            <div className="flex min-h-screen flex-col">
              <Header />
              <main className="flex-grow pb-20 md:pb-0">
                <AuthGuard>{children}</AuthGuard>
              </main>
              <Footer />
            </div>
            
            {/* Mobile Bottom Navigation for quick 1-tap thumb access */}
            <MobileBottomNav />

            {/* Welcome Onboarding Modal: Location, Notifications & Purpose Setup */}
            <WelcomeOnboardingModal />

            {/* Andhra Pradesh Pincode & Village Search overlay for #property-map */}
            <ApPincodeSearch />

            <Toaster />
          </AuthProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
