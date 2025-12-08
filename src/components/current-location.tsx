
'use client';

import { useState, useEffect } from 'react';
import { MapPin, Loader } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type LocationState = 'loading' | 'success' | 'error' | 'denied';

export function CurrentLocation() {
  const [location, setLocation] = useState<string | null>('Fetching Location...');
  const [status, setStatus] = useState<LocationState>('loading');
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            if (!response.ok) throw new Error('Reverse geocoding failed');
            
            const data = await response.json();
            const { city, state, country } = data.address;
            const displayLocation = city || state || country;

            if (displayLocation) {
              setLocation(displayLocation);
              setStatus('success');
            } else {
              throw new Error('Location name not found');
            }
          } catch (error) {
            console.error('Reverse geocoding error:', error);
            setLocation('Location Unavailable');
            setStatus('error');
            toast({
              variant: 'destructive',
              title: 'Location Error',
              description: 'Could not determine your location name.',
            });
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
          if (error.code === error.PERMISSION_DENIED) {
            setLocation('Permission Denied');
            setStatus('denied');
            toast({
              title: 'Location Access Denied',
              description: 'Enable location services to see your current location.',
            });
          } else {
            setLocation('Location Error');
            setStatus('error');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      setLocation('Not Supported');
      setStatus('error');
    }
  }, [toast]);
  
  const baseClasses = 'flex items-center gap-2 text-sm rounded-md px-3 py-1.5 transition-colors';

  const stateClasses = {
    loading: 'bg-muted text-muted-foreground',
    success: 'bg-background border',
    error: 'bg-destructive/10 text-destructive',
    denied: 'bg-destructive/10 text-destructive',
  };

  return (
    <div className={cn(baseClasses, stateClasses[status])}>
      {status === 'loading' && <Loader className="h-4 w-4 animate-spin" />}
      {status !== 'loading' && <MapPin className={cn("h-4 w-4", status === 'success' && 'text-primary')} />}
      <span className={cn(status === 'success' && 'font-semibold text-foreground')}>{location}</span>
    </div>
  );
}
