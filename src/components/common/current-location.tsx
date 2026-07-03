'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * CURRENT LOCATION COMPONENT
 * Functional MapPin button displayed in the absolute top-right corner.
 * Detects user location and syncs it with search filters.
 * Features a seamless marquee effect that scrolls left-to-right.
 * Displays: Area/Village, District, and State.
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detecting...');
  const { toast } = useToast();
  
  const hasCheckedRef = useRef(false);

  const reverseGeocode = useCallback(async (latitude: number, longitude: number, isManual: boolean) => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'HousesHub-PropertyPortal/1.0' },
      });
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      const addr = data.address || {};
      
      // Extract Area (Village/Town/City)
      const area = addr.city || addr.town || addr.municipality || addr.suburb || addr.village || addr.hamlet || addr.neighbourhood || addr.city_district || 'Andhra Pradesh';
      
      // Extract District
      const district = addr.state_district || addr.county || '';
      
      // Extract State
      const state = addr.state || 'Andhra Pradesh';
      const postcode = addr.postcode || '';
      
      // Format the display name: Area, District, State
      const displayName = district 
        ? `${area}, ${district}, ${state}` 
        : `${area}, ${state}`;
        
      const fullSearchTerm = postcode ? `${displayName} ${postcode}` : displayName;
      
      setLocationName(displayName);
      setStatus('success');
      
      localStorage.setItem('detected_location', fullSearchTerm);
      localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      
      // Notify SearchFilters and other components
      window.dispatchEvent(new CustomEvent('location_detected', { 
        detail: { name: fullSearchTerm, area: area } 
      }));

      if (isManual) {
        toast({ title: "Location Updated", description: `You are in ${area}` });
      }
    } catch (e) {
      console.error("Location Lookup Error:", e);
      setStatus('error');
      setLocationName('Error');
    }
  }, [toast]);

  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (typeof window === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setLocationName('Unsupported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => reverseGeocode(position.coords.latitude, position.coords.longitude, isManual),
      (error) => {
        setStatus('error');
        setLocationName(error.code === error.PERMISSION_DENIED ? 'Denied' : 'Timeout');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [reverseGeocode]);

  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const cachedLocation = localStorage.getItem('detected_location');
    const cachedCoords = localStorage.getItem('detected_coords');

    if (cachedLocation && cachedCoords) {
      try {
        const parts = cachedLocation.split(',');
        // For cached view, we just show the name stored
        setLocationName(cachedLocation.split(' ').slice(0, 3).join(' ').replace(/,$/, ''));
        setStatus('success');
      } catch (err) {
        fetchLocation();
      }
    } else {
      fetchLocation();
    }
  }, [fetchLocation]);

  return (
    <div className="flex items-center">
      <Button 
        variant="ghost" 
        size="sm" 
        className={cn(
          "h-10 px-4 rounded-full border border-primary/30 bg-primary/5 hover:bg-primary/10 flex items-center gap-3 transition-all group shadow-sm",
          status === 'success' && "border-accent/50 bg-accent/5"
        )}
        onClick={() => fetchLocation(true)}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <Loader className="h-4 w-4 animate-spin text-primary" />
        ) : (
          <MapPin className={cn(
            "h-4 w-4 transition-transform group-hover:scale-125", 
            status === 'success' ? "text-accent fill-accent/20" : "text-primary"
          )} />
        )}
        
        <div className="flex flex-col items-start leading-none text-left overflow-hidden">
          <span className="text-[10px] font-black uppercase tracking-[0.1em] text-muted-foreground opacity-70">Location</span>
          <div className="w-[100px] sm:w-[150px] overflow-hidden whitespace-nowrap">
            <div className="inline-block animate-marquee-ltr whitespace-nowrap text-xs font-bold text-foreground">
              <span className="mr-8">{locationName}</span>
              <span className="mr-8">{locationName}</span>
            </div>
          </div>
        </div>
        
        <RefreshCw className={cn(
          "h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity ml-1",
          status === 'loading' && "animate-spin"
        )} />
      </Button>
    </div>
  );
}
