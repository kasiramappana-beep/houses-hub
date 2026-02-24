
'use client';

import { useState, useEffect } from 'react';
import { MapPin, Loader, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied';

export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [locationName, setLocationName] = useState<string>('Fetching Location...');
  const { toast } = useToast();

  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus('error');
      setLocationName('Geolocation not supported');
      toast({
        variant: 'destructive',
        title: 'Location Not Supported',
        description: 'Your browser does not support geolocation.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          if (!response.ok) {
            throw new Error('Failed to fetch location name');
          }
          const data = await response.json();
          const address = data.address;
          const city = address.city || address.town || address.village || address.hamlet;
          const state = address.state;
          if (city && state) {
            setLocationName(`${city}, ${state}`);
          } else {
            setLocationName(data.display_name);
          }
          setStatus('success');
        } catch (e) {
          setStatus('error');
          setLocationName('Location lookup failed');
          toast({
            variant: 'destructive',
            title: 'Location Error',
            description: 'Could not look up your location.',
          });
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setLocationName('Permission Denied');
          toast({
            variant: 'destructive',
            title: 'Location Access Denied',
            description: 'Enable location services in your browser settings to use this feature.',
          });
        } else {
          setStatus('error');
          setLocationName('Location Unavailable');
          toast({
            variant: 'destructive',
            title: 'Location Error',
            description: 'Could not fetch your location at this time.',
          });
        }
      }
    );
  }, [toast]);
  
  const baseClasses = 'flex items-center gap-2 text-sm rounded-md px-3 py-1.5 transition-colors max-w-[250px] overflow-hidden fixed top-4 right-4 z-50';

  const statusIcons: Record<LocationStatus, React.ReactNode> = {
    loading: <Loader className="h-4 w-4 animate-spin shrink-0" />,
    success: <MapPin className="h-4 w-4 shrink-0 text-primary" />,
    denied: <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />,
    error: <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />,
  };

  const statusClassNames: Record<LocationStatus, string> = {
    loading: 'bg-muted text-muted-foreground',
    success: 'bg-background border',
    denied: 'bg-destructive/10 text-destructive',
    error: 'bg-destructive/10 text-destructive',
  };

  return (
    <div className={cn(baseClasses, statusClassNames[status])}>
      {statusIcons[status]}
      <span className='truncate whitespace-nowrap'>{locationName}</span>
    </div>
  );
}
