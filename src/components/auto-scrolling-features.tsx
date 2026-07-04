'use client';

import React, { useState, useEffect } from 'react';
import { Home, ChevronRight, Map as MapIcon, Loader } from 'lucide-react';
import { cn } from '@/lib/utils';
import dynamic from 'next/dynamic';

// STEP 3: Dynamically import Map instance to avoid SSR issues with Leaflet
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

interface FeatureStep {
  id: string;
  title: string;
  description: string;
  badgeColor: string;
}

const BUY_STEP: FeatureStep = {
  id: 'buy',
  title: 'Smart Map View',
  description: 'Track verified properties across Andhra Pradesh on our specialized high-contrast map.',
  badgeColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20'
};

/**
 * AUTO SCROLLING FEATURES
 * Integrated with STEP 3-5: Live Property Tracking Map.
 */
export function AutoScrollingFeatures() {
  const [progress, setProgress] = useState(0);
  const [isActive, setIsActive] = useState(true);
  
  const AUTO_PLAY_INTERVAL = 12000; 
  const UPDATE_INTERVAL = 50; 

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prevProgress) => {
        if (prevProgress >= 100) return 0;
        return prevProgress + (UPDATE_INTERVAL / AUTO_PLAY_INTERVAL) * 100;
      });
    }, UPDATE_INTERVAL);

    return () => clearInterval(timer);
  }, []);

  return (
    <section className="w-full max-w-6xl mx-auto px-4 py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        
        {/* INTERACTIVE FEATURE TABS (LEFT) */}
        <div className="lg:col-span-5 flex flex-col gap-6 order-2 lg:order-1">
          <div className="space-y-3">
            <Badge className="bg-primary/10 text-primary border-primary/20 font-black px-3 py-1 uppercase text-[10px] tracking-widest">Interactive Features</Badge>
            <h3 className="font-headline text-3xl font-bold tracking-tight text-foreground uppercase">
              Live Property Portal
            </h3>
            <p className="text-muted-foreground text-sm font-medium leading-relaxed">
              Explore your future home using our vehicle-tracking inspired interface. Click markers for instant pricing and navigation.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <button 
              onClick={() => { setProgress(0); setIsActive(true); }}
              className={cn(
                "flex items-start text-left gap-5 p-6 rounded-[2rem] border transition-all relative overflow-hidden group shadow-sm",
                isActive ? "border-primary/30 bg-card" : "border-transparent bg-muted/30 opacity-60"
              )}
            >
              {/* Dynamic Progress Bar */}
              {isActive && (
                <div 
                  className="absolute top-0 left-0 h-[3px] bg-primary transition-all ease-linear"
                  style={{ width: `${progress}%` }}
                />
              )}

              <div className={cn(
                "p-3 rounded-2xl border shrink-0 transition-transform group-hover:scale-110", 
                BUY_STEP.badgeColor
              )}>
                <MapIcon className="h-6 w-6" />
              </div>

              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline font-bold text-lg text-foreground uppercase">
                    {BUY_STEP.title}
                  </span>
                  <ChevronRight className={cn(
                    "h-5 w-5 text-primary transition-transform",
                    isActive ? "translate-x-0" : "translate-x-[-4px]"
                  )} />
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed line-clamp-2">
                  {BUY_STEP.description}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* STEP 3-5: DYNAMIC MAP CONTAINER (RIGHT) */}
        <div className="lg:col-span-7 order-1 lg:order-2">
          <div className="relative aspect-[16/10] w-full rounded-[2.5rem] border-4 border-background bg-card overflow-hidden shadow-2xl ring-1 ring-border/50 group/map">
            
            <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent pointer-events-none z-10" />
            
            {/* Map Overlay Indicator */}
            <div className="absolute top-6 left-6 z-20 flex items-center gap-2 px-4 py-2 bg-black/60 backdrop-blur-xl rounded-full border border-white/10 text-white text-[10px] font-black uppercase tracking-widest shadow-xl pointer-events-none">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
              </span>
              Live Property Tracking
            </div>

            <div className="absolute inset-0 w-full h-full">
              <PropertyMap />
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}

// Local helper badge
function Badge({ className, children }: { className?: string, children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2", className)}>{children}</span>
}