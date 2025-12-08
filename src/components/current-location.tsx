
'use client';

import { useState, useEffect } from 'react';
import { MapPin, Loader } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function CurrentLocation() {
  const [location, setLocation] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            // Using a free, no-key-required reverse geocoding service
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            if (!response.ok) {
              throw new Error('Failed to fetch location details.');
            }
            const data = await response.json();
            const { city, state, country } = data.address;
            const displayLocation = city || state || country;
            setLocation(displayLocation ? `${displayLocation}` : 'Location found');
          } catch (error) {
            console.error('Reverse geocoding error:', error);
            setLocation('Location unavailable');
            toast({
              variant: 'destructive',
              title: 'Location Error',
              description: 'Could not determine your location name.',
            });
          } finally {
            setIsLoading(false);
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
          setLocation('Permission denied');
          setIsLoading(false);
          if (error.code === error.PERMISSION_DENIED) {
            toast({
              title: 'Location Access Denied',
              description: 'Please enable location services in your browser to see your current location.',
            });
          }
        }
      );
    } else {
      setLocation('Geolocation not supported');
      setIsLoading(false);
    }
  }, [toast]);
  
  const baseClasses = 'flex items-center gap-2 text-sm rounded-md px-3 py-1.5 transition-colors';

  if (isLoading) {
    return (
      <div className={`${baseClasses} bg-muted`}>
        <Loader className="h-4 w-4 animate-spin text-muted-foreground" />
        <span className="text-muted-foreground">Fetching Location...</span>
      </div>
    );
  }
  
  if (!location || location === 'Permission denied' || location === 'Location unavailable' || location === 'Geolocation not supported' ) {
     return (
       <div className={`${baseClasses} bg-destructive/10 text-destructive`}>
         <MapPin className="h-4 w-4" />
         <span>{location || "Unknown Location"}</span>
       </div>
     );
  }

  return (
    <div className={`${baseClasses} bg-white dark:bg-zinc-800 border border-border`}>
      <MapPin className="h-4 w-4 text-primary" />
      <span className="font-semibold text-foreground">{location}</span>
    </div>
  );
}
