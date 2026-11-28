'use client';

import { useState, useEffect } from 'react';

/**
 * Animated Splash Screen component.
 * Duration reduced to 3 seconds to improve perceived app startup speed.
 */
export function SplashScreen() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 3000); // Reduced from 5000 to 3000
    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white px-6 animate-fadeOutLoader pointer-events-none">
      <div className="text-center animate-pulseScale max-w-full">
        <div className="mb-[24px] sm:mb-[30px] flex justify-center">
          <svg 
            className="w-[64px] sm:w-[70px] fill-none stroke-[#2563eb] stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1000] [stroke-dashoffset:1000] animate-draw" 
            viewBox="0 0 24 24"
          >
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
        </div>
        <h1 className="font-montserrat text-[1.85rem] sm:text-[2.2rem] uppercase tracking-[3px] sm:tracking-[4px] text-[#1e3a8a] m-0 opacity-0 animate-fadeIn">
          House Hub
        </h1>
        <p className="font-playfair text-[1.15rem] sm:text-[1.4rem] italic mt-[10px] bg-gradient-to-r from-[#1e3a8a] via-[#60a5fa] to-[#1e3a8a] bg-[length:200%_auto] bg-clip-text text-transparent opacity-0 animate-slideUp animate-shimmer">
          Find your next home
        </p>
      </div>
    </div>
  );
}
