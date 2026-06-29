'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Home, ChevronRight } from 'lucide-react';

interface FeatureStep {
  id: string;
  title: string;
  description: string;
  videoSrc: string; 
  badgeColor: string;
}

const BUY_STEP: FeatureStep = {
  id: 'buy',
  title: 'Buy a Home',
  description: 'Find verified properties with clear titles across Andhra Pradesh.',
  videoSrc: 'https://assets.mixkit.co/videos/preview/mixkit-selecting-a-location-on-a-map-41724-large.mp4',
  badgeColor: 'text-blue-500 bg-blue-500/10 border-blue-500/20'
};

export function AutoScrollingFeatures() {
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  
  const AUTO_PLAY_INTERVAL = 5000; // 5 seconds duration
  const UPDATE_INTERVAL = 50; // Progress updates smoothly every 50ms

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch((err) => {
        console.log("Autoplay context waiting for user interaction:", err);
      });
    }

    const timer = setInterval(() => {
      setProgress((prevProgress) => {
        if (prevProgress >= 100) {
          if (videoRef.current) {
            videoRef.current.currentTime = 0;
            videoRef.current.play().catch(() => {});
          }
          return 0;
        }
        return prevProgress + (UPDATE_INTERVAL / AUTO_PLAY_INTERVAL) * 100;
      });
    }, UPDATE_INTERVAL);

    return () => clearInterval(timer);
  }, []);

  return (
    <section className="w-full max-w-6xl mx-auto px-4 py-12 border-b border-border/50">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        
        {/* Left Side Info Panel */}
        <div className="lg:col-span-5 flex flex-col gap-4 order-2 lg:order-1">
          <div className="space-y-2 mb-2">
            <h3 className="text-2xl font-bold tracking-tight text-foreground">
              Your Complete Property Journey
            </h3>
            <p className="text-muted-foreground text-sm">
              Houses Hub makes transitions simple. Watch how our process works.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-start text-left gap-4 p-4 rounded-xl border border-primary/20 bg-card shadow-sm relative overflow-hidden group">
              
              {/* Native React Dynamic Progress Bar */}
              <div 
                className="absolute top-0 left-0 h-[2px] bg-primary transition-all ease-linear"
                style={{ width: `${progress}%` }}
              />

              <div className={`p-2 rounded-lg border shrink-0 ${BUY_STEP.badgeColor}`}>
                <Home className="h-5 w-5" />
              </div>

              <div className="space-y-0.5 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-foreground">
                    {BUY_STEP.title}
                  </span>
                  <ChevronRight className="h-4 w-4 text-primary translate-x-0.5" />
                </div>
                <p className="text-muted-foreground text-xs line-clamp-2">
                  {BUY_STEP.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Automatic Video Player Window */}
        <div className="lg:col-span-7 order-1 lg:order-2">
          <div className="relative aspect-video w-full rounded-2xl border border-border bg-card overflow-hidden shadow-md">
            
            <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent pointer-events-none z-10" />

            <div className="absolute inset-0 w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                src={BUY_STEP.videoSrc}
                muted
                loop
                playsInline
                autoPlay
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
