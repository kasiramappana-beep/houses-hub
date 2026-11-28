'use client';

import React from 'react';
import { Loader } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

// Dynamically import Map instance to avoid SSR issues with Leaflet
const PropertyMap = dynamic(
  () => import('./property/property-map').then((mod) => mod.PropertyMap),
  { 
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full w-full bg-muted/20">
        <Loader className="animate-spin h-8 w-8 text-primary" />
      </div>
    )
  }
);

/**
 * PROPERTY MAP SECTION
 * Preserves the interactive Leaflet map, BHK markers, theme switching, and user location controls.
 * Removed the cluttered left sidebar and live property indicator tags for a clean, full-width desktop view.
 */
export function AutoScrollingFeatures() {
  const pathname = usePathname();
  const isRentPage = pathname === '/rent';

  return (
    <section className="w-full max-w-6xl mx-auto px-3 sm:px-4 py-8 sm:py-16">
      <div className="w-full">
        <div className="mb-4 sm:mb-6 text-center sm:text-left">
          <h2 className="font-headline text-2xl sm:text-3xl font-bold tracking-tight text-foreground uppercase">
            {isRentPage ? 'Rental Properties Map' : 'Explore Properties on Map'}
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm font-medium mt-1">
            Click any marker or BHK badge to view details, switch map themes, or center on your location.
          </p>
        </div>

        {/* STEP 3-5: DYNAMIC MAP CONTAINER (FULL WIDTH, PRESERVED MAP & LOCATION CONTROLS) */}
        <div 
          id="property-map" 
          className="relative h-[380px] sm:h-[480px] lg:h-[540px] w-full rounded-2xl sm:rounded-[2.5rem] border-2 sm:border-4 border-background bg-card overflow-hidden shadow-2xl ring-1 ring-border/50 group/map isolate z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent pointer-events-none z-10" />

          <div className="absolute inset-0 w-full h-full">
            <PropertyMap mode={isRentPage ? 'rental' : 'sale'} />
          </div>
        </div>
      </div>
    </section>
  );
}
