'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  MapPin, 
  Loader, 
  Navigation, 
  Search, 
  Check, 
  ChevronDown, 
  Sparkles, 
  X, 
  RefreshCw, 
  AlertCircle,
  LocateFixed,
  Info,
  MapPinOff,
  Lock
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useRouter } from 'next/navigation';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';
type LocationSource = 'gps' | 'manual' | 'ip';

interface LocationResult {
  place_id: number | string;
  display_name: string;
  name: string;
  lat: string;
  lon: string;
}

// Popular hub locations for quick one-click selection
const POPULAR_LOCATIONS = [
  { name: 'Agiripalle', state: 'Eluru District', coords: { lat: 16.6691, lng: 80.7305 }, pincode: '521211' },
  { name: 'Bhimavaram', state: 'West Godavari', coords: { lat: 16.5449, lng: 81.5212 }, pincode: '534201' },
  { name: 'Undi', state: 'West Godavari', coords: { lat: 16.5866, lng: 81.4608 }, pincode: '534199' },
  { name: 'Vijayawada', state: 'NTR District', coords: { lat: 16.5062, lng: 80.6480 }, pincode: '520001' },
  { name: 'Gopalapuram', state: 'East Godavari', coords: { lat: 17.1084, lng: 81.5422 }, pincode: '534316' },
  { name: 'Rajahmundry', state: 'East Godavari', coords: { lat: 17.0005, lng: 81.8040 }, pincode: '533101' },
  { name: 'Kakinada', state: 'Kakinada', coords: { lat: 16.9891, lng: 82.2475 }, pincode: '533001' },
  { name: 'Eluru', state: 'Eluru', coords: { lat: 16.7107, lng: 81.0952 }, pincode: '534001' },
  { name: 'Hyderabad', state: 'Telangana', coords: { lat: 17.3850, lng: 78.4867 }, pincode: '500001' },
];

/**
 * CURRENT LOCATION COMPONENT
 * Functional location pill & selector in the top navigation bar.
 * Detects user physical/GPS/IP location, allows quick search & popular hubs,
 * provides full transparency on GPS vs IP accuracy, and syncs with search filters and the property map.
 */
export function CurrentLocation() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationSource, setLocationSource] = useState<LocationSource>('gps');
  const [locationName, setLocationName] = useState<string>('Select Location');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [showPermissionDialog, setShowPermissionDialog] = useState(false);
  const { toast } = useToast();
  
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasCheckedRef = useRef(false);

  // Broadcast location event to sync Header, SearchFilters and PropertyMap
  const broadcastLocation = useCallback((name: string, area: string, coordinates: { lat: number; lng: number }) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('location_detected', {
      detail: {
        name,
        area: area || name.split(',')[0]?.trim() || name,
        coords: coordinates,
      },
    }));
  }, []);

  // Save selected location to state & localStorage
  const applyLocation = useCallback((
    name: string, 
    coordinates: { lat: number; lng: number }, 
    source: LocationSource = 'gps', 
    showToast = false
  ) => {
    setLocationName(name);
    setCoords(coordinates);
    setLocationSource(source);
    setStatus('success');
    setPermissionNotice(null);

    if (typeof window !== 'undefined') {
      localStorage.setItem('detected_location', name);
      localStorage.setItem('detected_coords', JSON.stringify(coordinates));
      localStorage.setItem('detected_location_source', source);
    }

    const area = name.split(',')[0]?.trim() || name;
    broadcastLocation(name, area, coordinates);

    if (showToast && typeof window !== 'undefined') {
      const currentPath = window.location.pathname;
      if (currentPath === '/' || currentPath === '/rent') {
        const params = new URLSearchParams(window.location.search);
        params.set('location', area);
        params.delete('q');
        router.push(`${currentPath}?${params.toString()}`);
      }
    }

    if (showToast) {
      toast({
        title: source === 'gps' ? 'GPS Location Verified' : 'Location Updated',
        description: `Set to ${name}`,
      });
    }
  }, [broadcastLocation, router, toast]);

  // Reverse Geocoding via Nominatim
  // Reverse Geocoding via server API route
  const reverseGeocode = useCallback(async (
    latitude: number, 
    longitude: number, 
    source: LocationSource, 
    isManual: boolean, 
    fallbackPostal = ''
  ): Promise<string> => {
    try {
      const url = `/api/reverse-geocode?lat=${latitude}&lng=${longitude}`;
      const response = await fetch(url);
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      if (data.success && data.name) {
        applyLocation(data.name, { lat: latitude, lng: longitude }, source, isManual);
        return data.name;
      }
      throw new Error("Invalid response format");
    } catch (e) {
      console.warn("Reverse Geocode Error:", e);
      const fallbackName = `Bhimavaram, West Godavari - 534201`;
      applyLocation(fallbackName, { lat: latitude, lng: longitude }, source, isManual);
      return fallbackName;
    }
  }, [applyLocation]);

  // Fallback IP-based detection when GPS is not supported or completely unavailable
  const fetchIPLocation = useCallback(async (isManual = false) => {
    try {
      const res = await fetch('/api/ip-location');
      if (res.ok) {
        const ipData = await res.json();
        if (ipData.success && ipData.coords) {
          applyLocation(ipData.name, ipData.coords, 'ip', isManual);
          return;
        }
      }
    } catch (err) {
      console.warn("IP Geolocation failed:", err);
    }

    // Default fallback
    applyLocation('Bhimavaram, West Godavari - 534201', { lat: 16.5449, lng: 81.5212 }, 'manual', isManual);
  }, [applyLocation]);

  // Primary GPS / Browser Geolocation triggered on click of the location symbol or button
  const detectGPSLocation = useCallback(async (isManual = true) => {
    setStatus('loading');
    setPermissionNotice(null);

    if (typeof window === 'undefined' || !navigator.geolocation) {
      toast({
        title: "Geolocation Unsupported",
        description: "Your browser does not support GPS location.",
        variant: "destructive",
      });
      await fetchIPLocation(isManual);
      return;
    }

    // Check modern Permissions API if supported
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      try {
        const permissionStatus = await navigator.permissions.query({ name: 'geolocation' });
        if (permissionStatus.state === 'denied') {
          setStatus('denied');
          setShowPermissionDialog(true);
          setPermissionNotice("Location permission is blocked in your browser. Click the lock icon to allow.");
          await fetchIPLocation(false);
          return;
        }
      } catch (err) {
        // Permissions query not supported in all browsers, proceed to getCurrentPosition
      }
    }

    const tryStandardAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          await reverseGeocode(position.coords.latitude, position.coords.longitude, 'gps', isManual);
          setStatus('success');
          setShowPermissionDialog(false);
          setIsOpen(false);
        },
        async (error) => {
          console.warn("Standard accuracy geolocation failed:", error.message);
          if (error.code === error.PERMISSION_DENIED) {
            setStatus('denied');
            setShowPermissionDialog(true);
            setPermissionNotice("Location permission is blocked in your browser. Click the lock icon to allow.");
          } else {
            setPermissionNotice("GPS hardware unavailable on this device. Using approximate network IP.");
          }
          await fetchIPLocation(isManual);
        },
        { enableHighAccuracy: false, timeout: 3000, maximumAge: 120000 }
      );
    };

    // Stage 1: High Accuracy GPS (triggers browser native prompt if not yet granted)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        await reverseGeocode(position.coords.latitude, position.coords.longitude, 'gps', isManual);
        setStatus('success');
        setShowPermissionDialog(false);
        setIsOpen(false);
      },
      async (error) => {
        console.warn("High accuracy geolocation failed:", error.message);
        if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setShowPermissionDialog(true);
          setPermissionNotice("Location permission was not granted. Please allow location access in your browser.");
          await fetchIPLocation(false);
        } else {
          // Timeout or position unavailable -> fallback to standard accuracy
          tryStandardAccuracy();
        }
      },
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 60000 }
    );
  }, [fetchIPLocation, reverseGeocode, toast]);

  // Search places via Nominatim autocomplete or postal code
  const handleSearchChange = (query: string) => {
    setSearchQuery(query);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const isPincode = /^\d{6}$/.test(trimmed);
        const url = isPincode
          ? `/api/search-location?postalcode=${encodeURIComponent(trimmed)}`
          : `/api/search-location?q=${encodeURIComponent(trimmed)}`;
        
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data.results && Array.isArray(data.results)) {
            setSearchResults(data.results);
          }
        }
      } catch (err) {
        console.warn("Search geocode failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  };

  // Select place from search result
  const handleSelectSearchResult = (result: LocationResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    
    // Format nice display string: First 2-3 parts
    const parts = result.display_name.split(',').map(s => s.trim());
    const shortName = parts.slice(0, 3).join(', ');
    
    applyLocation(shortName, { lat, lng }, 'manual', true);
    setSearchQuery('');
    setSearchResults([]);
    setIsOpen(false);
  };

  // Select popular hub chip
  const handleSelectPopular = (item: typeof POPULAR_LOCATIONS[0]) => {
    const fullName = `${item.name}, ${item.state} - ${item.pincode}`;
    applyLocation(fullName, item.coords, 'manual', true);
    setIsOpen(false);
  };

  // Clear cache and re-detect live GPS
  const handleForceRefresh = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('detected_location');
      localStorage.removeItem('detected_coords');
      localStorage.removeItem('detected_location_source');
    }
    detectGPSLocation(true);
  };

  // On mount: restore cached location immediately or detect
  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const cachedLocation = localStorage.getItem('detected_location');
    const cachedCoords = localStorage.getItem('detected_coords');
    const cachedSource = (localStorage.getItem('detected_location_source') as LocationSource) || 'ip';

    if (cachedLocation && cachedCoords) {
      try {
        const parsedCoords = JSON.parse(cachedCoords);
        setLocationName(cachedLocation);
        setCoords(parsedCoords);
        setLocationSource(cachedSource);
        setStatus('success');

        const broadcast = () => {
          broadcastLocation(cachedLocation, cachedLocation.split(',')[0]?.trim() || cachedLocation, parsedCoords);
        };
        broadcast();
        setTimeout(broadcast, 500);

        return;
      } catch {
        // ignore JSON parse error
      }
    }

    // Default to silent IP location detection on mount (NO GPS permission prompt on load!)
    fetchIPLocation(false);
  }, [broadcastLocation, fetchIPLocation]);

  // Listen for location updates broadcast anywhere in the app (e.g. Onboarding, SearchFilters, Map)
  useEffect(() => {
    const handleLocationUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.name) {
        setLocationName(detail.name);
        if (detail.coords) setCoords(detail.coords);
        setStatus('success');
      }
    };
    window.addEventListener('location_detected', handleLocationUpdate);
    return () => window.removeEventListener('location_detected', handleLocationUpdate);
  }, []);

  // Real-time position tracking when user chose "While using app"
  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) return;
    const mode = localStorage.getItem('houses_hub_location_mode');
    if (mode !== 'while_using') return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords((prev) => {
          if (prev) {
            const dLat = Math.abs(prev.lat - latitude);
            const dLng = Math.abs(prev.lng - longitude);
            if (dLat < 0.004 && dLng < 0.004) return prev;
          }
          const newCoords = { lat: latitude, lng: longitude };
          localStorage.setItem('detected_coords', JSON.stringify(newCoords));
          broadcastLocation(locationName, locationName.split(',')[0]?.trim() || locationName, newCoords);
          return newCoords;
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [broadcastLocation, locationName]);

  const isLongName = locationName.length > 22;

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <div 
          className="h-10 rounded-full border border-orange-500/60 bg-orange-500/15 hover:bg-orange-500/25 flex items-center transition-all group shadow-sm text-left pl-1.5 pr-2.5 sm:pr-3 gap-1 sm:gap-1.5 shrink-0"
        >
          {/* THE LOCATION SYMBOL AT TOP: Clicking directly fetches & renders current GPS location */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              detectGPSLocation(true);
            }}
            title="Click location symbol to detect and render your current GPS location"
            className="flex items-center justify-center h-7 w-7 rounded-full bg-background/60 hover:bg-orange-500/20 hover:scale-110 active:scale-95 transition-all text-orange-500 shrink-0 cursor-pointer shadow-xs focus:outline-none"
          >
            {status === 'loading' ? (
              <Loader className="h-4 w-4 animate-spin text-orange-500 shrink-0" />
            ) : (
              <MapPin className="h-4 w-4 transition-transform hover:scale-110 shrink-0 text-orange-500 fill-orange-500/20" />
            )}
          </button>

          {/* Status Indicator */}
          {status === 'success' && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-orange-400"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
            </span>
          )}
          
          {/* Location Name & Dropdown Arrow - Opens the Selector Popover */}
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 overflow-hidden text-left cursor-pointer focus:outline-none"
              title="Click to search or pick another town"
            >
              <div className="flex flex-col items-start leading-none overflow-hidden max-w-[75px] xs:max-w-[120px] sm:max-w-[180px]">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-black uppercase tracking-[0.12em] text-muted-foreground opacity-90 hidden xs:inline">
                    Location
                  </span>
                  {(locationSource === 'ip' || status === 'denied') && (
                    <span className="text-[8px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-tighter">
                      (Est)
                    </span>
                  )}
                </div>
                <div className="w-full overflow-hidden whitespace-nowrap">
                  <span className={cn(
                    "text-xs font-black text-foreground truncate block",
                    isLongName && "animate-marquee-rtl"
                  )}>
                    {locationName}{isLongName ? ` • ${locationName}` : ''}
                  </span>
                </div>
              </div>
              
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground opacity-70 group-hover:opacity-100 transition-transform group-data-[state=open]:rotate-180 shrink-0 ml-0.5" />
            </button>
          </PopoverTrigger>
        </div>

      <PopoverContent 
        className="w-[92vw] max-w-[360px] p-3.5 sm:p-4 rounded-2xl shadow-2xl border-border/60 bg-background/95 backdrop-blur-md" 
        align="end"
        sideOffset={8}
        collisionPadding={10}
      >
        <div className="flex flex-col gap-3">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <h4 className="font-bold text-sm leading-none">Your Location</h4>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {(status === 'denied' || permissionNotice) ? (
                    <span className="text-orange-500 font-medium">⚠️ GPS Blocked • Pick town or allow in browser</span>
                  ) : locationSource === 'gps' ? (
                    "📍 Verified with device GPS"
                  ) : locationSource === 'manual' ? (
                    "🎯 Custom selected town"
                  ) : (
                    "⚠️ Estimated via Network (Click GPS or pick town)"
                  )}
                </p>
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
              onClick={handleForceRefresh}
              title="Force re-detect GPS"
              disabled={status === 'loading'}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", status === 'loading' && "animate-spin text-primary")} />
            </Button>
          </div>

          {/* Network IP Warning notice if location was only guessed by ISP */}
          {locationSource === 'ip' && (
            <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-950 dark:text-orange-200 text-xs flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />
              <div className="leading-snug">
                <span className="font-semibold block">Network/ISP estimate detected:</span>
                Your broadband provider routed you to <strong className="underline">{locationName.split(',')[0]}</strong>. 
                Click <strong>"Use My GPS Location"</strong> below or select your actual town.
              </div>
            </div>
          )}

          {/* Permission notice if blocked */}
          {permissionNotice && (
            <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-start gap-2">
              <Info className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
              <div className="leading-snug">{permissionNotice}</div>
            </div>
          )}

          {/* Detect GPS Button */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 justify-start gap-2.5 rounded-xl border-orange-500/40 bg-orange-500/5 hover:bg-orange-500/15 text-orange-600 dark:text-orange-400 font-semibold text-xs shadow-sm transition-all"
            onClick={() => detectGPSLocation(true)}
            disabled={status === 'loading'}
          >
            {status === 'loading' ? (
              <Loader className="h-5 w-5 animate-spin text-orange-500 shrink-0" />
            ) : (
              <LocateFixed className="h-5 w-5 text-orange-500 shrink-0" />
            )}
            <div className="flex flex-col items-start text-left leading-tight">
              <span className="text-xs font-bold text-foreground">
                {status === 'loading' ? 'Acquiring Exact Device GPS...' : 'Use My Exact GPS Location'}
              </span>
              <span className="text-[10px] text-muted-foreground font-normal">
                High-precision device GPS / Wi-Fi positioning
              </span>
            </div>
          </Button>

          {/* Search Input Box */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search city, town or pincode..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 pr-8 h-10 rounded-xl bg-muted/40 border-border/60 text-xs font-medium focus-visible:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          {isSearching && (
            <div className="flex items-center justify-center py-4 text-xs text-muted-foreground gap-2">
              <Loader className="h-3.5 w-3.5 animate-spin text-primary" />
              <span>Searching locations in India...</span>
            </div>
          )}

          {!isSearching && searchResults.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-xl border border-border/40 divide-y divide-border/30 bg-muted/20">
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => handleSelectSearchResult(item)}
                  className="w-full p-2.5 text-left hover:bg-primary/10 transition-colors flex items-start gap-2 text-xs"
                >
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                  <span className="line-clamp-2 leading-snug">{item.display_name}</span>
                </button>
              ))}
            </div>
          )}

          {!isSearching && searchQuery.trim().length >= 2 && searchResults.length === 0 && (
            <p className="text-center py-2 text-[11px] text-muted-foreground">
              No matching places found. Try another city or pincode.
            </p>
          )}

          {/* Popular Locations */}
          <div className="pt-1">
            <div className="flex items-center gap-1.5 mb-2">
              <Sparkles className="h-3 w-3 text-accent" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Popular Hubs (One-Click)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {POPULAR_LOCATIONS.map((item) => {
                const isSelected = locationName.toLowerCase().includes(item.name.toLowerCase());
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleSelectPopular(item)}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all text-left",
                      isSelected 
                        ? "border-accent bg-accent/15 text-accent shadow-xs" 
                        : "border-border/50 bg-card hover:bg-muted/60 hover:border-primary/40 text-foreground"
                    )}
                  >
                    <div className="flex flex-col truncate pr-1">
                      <span className="truncate">{item.name}</span>
                      <span className="text-[9px] text-muted-foreground font-normal truncate">{item.state} • {item.pincode}</span>
                    </div>
                    {isSelected && <Check className="h-3 w-3 text-accent shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>

    {/* Location Permission Guidance Dialog */}
    <Dialog open={showPermissionDialog} onOpenChange={setShowPermissionDialog}>
      <DialogContent className="max-w-md p-6 rounded-3xl z-[10000] border-border/80 bg-background/95 backdrop-blur-xl">
        <DialogHeader className="space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <MapPinOff className="h-7 w-7" />
          </div>
          <DialogTitle className="text-center font-headline text-xl font-bold uppercase tracking-tight">
            Location Permission Required
          </DialogTitle>
          <DialogDescription className="text-center text-xs text-muted-foreground leading-relaxed">
            To show verified houses and rental listings near your real location, please allow browser location access.
          </DialogDescription>
        </DialogHeader>

        <div className="my-3 space-y-2.5 rounded-2xl bg-muted/40 p-4 border border-border/60 text-xs">
          <p className="font-bold text-foreground flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-primary" />
            How to allow location in your browser:
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground leading-relaxed pl-1 font-medium">
            <li>Click the <strong>lock or settings icon (🔒)</strong> on the left side of your browser address bar.</li>
            <li>Find <strong>&quot;Location&quot;</strong> and toggle it to <strong>&quot;Allow&quot;</strong>.</li>
            <li>Click <strong>&quot;Try Again&quot;</strong> below to detect your current location.</li>
          </ol>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 mt-2">
          <Button
            className="flex-1 rounded-full font-black text-xs uppercase tracking-wider bg-primary text-primary-foreground h-11 shadow-lg hover:scale-105 transition-transform"
            onClick={() => {
              setShowPermissionDialog(false);
              detectGPSLocation(true);
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
          <Button
            variant="outline"
            className="flex-1 rounded-full font-bold text-xs uppercase tracking-wider h-11"
            onClick={() => {
              setShowPermissionDialog(false);
              setIsOpen(true);
            }}
          >
            Select Town Manually
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  </>
  );
}