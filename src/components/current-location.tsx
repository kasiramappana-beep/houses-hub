
'use client';

import { useState, useEffect } from 'react';
import { MapPin, Loader, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type LocationState = 'loading' | 'success' | 'error' | 'denied';

export function CurrentLocation() {
  const [locationState, setLocationState] = useState<LocationState>('loading');
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => {
          setLocationState('success');
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            setLocationState('denied');
            toast({
              title: 'Location Access Denied',
              description: 'Enable location services in your browser settings to see your current location.',
            });
          } else {
            setLocationState('error');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      setLocationState('error');
    }
  }, [toast]);

  if (locationState === 'error') {
    return null; // Don't render anything if there's a generic error
  }
  
  const baseClasses = 'flex items-center gap-2 text-sm rounded-md px-3 py-1.5 transition-colors max-w-[250px] overflow-hidden fixed top-4 right-4 z-50';

  const stateInfo = {
    loading: {
        icon: <Loader className="h-4 w-4 animate-spin shrink-0" />,
        text: 'Fetching Location...',
        className: 'bg-muted text-muted-foreground'
    },
    success: {
        icon: <MapPin className="h-4 w-4 shrink-0 text-primary" />,
        text: 'Location Enabled',
        className: 'bg-background border'
    },
    denied: {
        icon: <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />,
        text: 'Permission Denied',
        className: 'bg-destructive/10 text-destructive'
    },
  };

  const currentInfo = stateInfo[locationState];

  return (
    <div className={cn(baseClasses, currentInfo.className)}>
      {currentInfo.icon}
      <span className='whitespace-nowrap'>{currentInfo.text}</span>
    </div>
  );
}
