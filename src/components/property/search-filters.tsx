'use client';

/**
 * @fileOverview SEARCH FILTERS COMPONENT
 * Handles global search and filtering for both Buy and Rent pages.
 * Includes a functional current location Pin inside the input.
 */

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, Search, MapPin, Building2, Home, Warehouse, ArrowUpToLine, Loader, Navigation } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { propertyTypes } from '@/lib/data-options';
import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

const propertyTypeIcons: Record<string, React.ReactNode> = {
  flat: <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />,
  villa: <Warehouse className="mr-2 h-4 w-4 text-muted-foreground" />,
  house: <Home className="mr-2 h-4 w-4 text-muted-foreground" />,
  penthouse: <ArrowUpToLine className="mr-2 h-4 w-4 text-muted-foreground" />,
};

export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();
  
  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState<'rental' | 'sale'>('sale');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(100000000); 
  const [mounted, setMounted] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    setMounted(true);
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    const price = searchParams.get('maxPrice');
    const mode = searchParams.get('mode') as 'rental' | 'sale' | null;
    
    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(','));
    
    if (pathname === '/rent') {
        setListingType('rental');
        if (price) setMaxPrice(parseInt(price));
        else setMaxPrice(400000);
    } else {
        setListingType(mode || 'sale');
        if (price) setMaxPrice(parseInt(price));
        else setMaxPrice(100000000);
    }

    const handleLocationDetected = (e: Event) => {
      const { name } = (e as CustomEvent).detail;
      setLocation(name);
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, [searchParams, pathname]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast({ title: "Error", description: "Geolocation is not supported", variant: "destructive" });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
          const res = await fetch(url, { headers: { 'User-Agent': 'HousesHub-PropertyPortal/1.0' } });
          const data = await res.json();
          const area = data.address?.city || data.address?.town || data.address?.village || data.address?.suburb || 'Current Location';
          
          setLocation(area);
          
          // Notify App and Update Map
          window.dispatchEvent(new CustomEvent('location_detected', { 
            detail: { 
              name: area, 
              area: area, 
              coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } 
            } 
          }));
          
          toast({ title: "Location Found", description: `Searching in ${area}` });
        } catch (e) {
          toast({ title: "Error", description: "Could not identify location name", variant: "destructive" });
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        toast({ title: "Denied", description: "Please enable location access", variant: "destructive" });
      }
    );
  };

  const handleModeChange = (val: string) => {
    const newMode = val as 'rental' | 'sale';
    setListingType(newMode);
    if (newMode === 'rental') {
      setMaxPrice(400000);
    } else {
      setMaxPrice(100000000); 
    }
  };

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));
    params.set('mode', listingType);
    params.set('maxPrice', maxPrice.toString());
    
    const targetPath = (pathname === '/rent' && listingType === 'sale') ? '/' : pathname;
    router.push(`${targetPath}?${params.toString()}`);
  }, [location, selectedTypes, maxPrice, listingType, router, pathname]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const formatPrice = (value: number) => {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)} Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)} Lakh`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
    return `₹${value.toLocaleString('en-IN')}`;
  };

  if (!mounted) return null;

  const currentMaxLimit = listingType === 'rental' ? 400000 : 100000000;
  const currentStep = listingType === 'rental' ? 5000 : 1000000; 

  return (
    <div className="w-full rounded-2xl bg-card p-2 shadow-xl border border-border/50">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col items-center gap-2 md:flex-row">
          
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-accent z-10" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code"
              className="pl-10 pr-12 h-12 rounded-xl border-2 border-transparent bg-muted/30 focus-visible:border-primary/50 transition-all"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            {/* CLICKABLE CURRENT LOCATION PIN TRIGGER */}
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-accent/20 text-accent transition-colors disabled:opacity-50"
              title="Use current location"
            >
              {isLocating ? <Loader className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
            </button>
          </div>
          
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-12 w-full md:w-auto px-6 rounded-xl border-2 border-border/60 hover:border-primary/50 hover:bg-muted/50 transition-all">
                  <SlidersHorizontal className="mr-2 h-4 w-4 text-primary" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-72 p-4 rounded-xl shadow-2xl border-border/50" align="end">
                <div className="space-y-4">
                  <div>
                    <DropdownMenuLabel className="px-0 text-xs uppercase tracking-widest text-muted-foreground mb-2">Listing Type</DropdownMenuLabel>
                    <Tabs value={listingType} onValueChange={handleModeChange} className="w-full">
                      <TabsList className="grid w-full grid-cols-2 bg-muted/50">
                        <TabsTrigger value="rental" className="data-[state=active]:bg-background">Rent</TabsTrigger>
                        <TabsTrigger value="sale" className="data-[state=active]:bg-background">Buy</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <DropdownMenuSeparator />

                  <div>
                    <DropdownMenuLabel className="px-0 flex justify-between text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      <span>Max Budget</span>
                      <span className="text-primary font-bold">{formatPrice(maxPrice)}</span>
                    </DropdownMenuLabel>
                    <div className="pt-4 pb-4">
                      <Slider 
                        value={[maxPrice]} 
                        max={currentMaxLimit} 
                        min={0}
                        step={currentStep} 
                        onValueChange={(val) => setMaxPrice(val[0])}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-muted/50">
                       <span className="text-sm font-black text-primary uppercase">
                          {formatPrice(maxPrice)}
                       </span>
                       <span className="text-[10px] text-muted-foreground font-medium uppercase mt-0.5">Selected limit</span>
                    </div>
                  </div>

                  <DropdownMenuSeparator />
                  
                  <div>
                    <DropdownMenuLabel className="px-0 text-xs uppercase tracking-widest text-muted-foreground mb-2">Property Type</DropdownMenuLabel>
                    <div className="grid grid-cols-1 gap-1">
                       {propertyTypes.map((type) => (
                        <DropdownMenuCheckboxItem
                          key={type}
                          checked={selectedTypes.includes(type)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedTypes([...selectedTypes, type]);
                            } else {
                              setSelectedTypes(selectedTypes.filter((t) => t !== type));
                            }
                          }}
                          className="capitalize py-2"
                        >
                          <div className="flex items-center">
                            {propertyTypeIcons[type]}
                            {type}
                          </div>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full mt-4 rounded-xl h-11 shadow-lg bg-primary hover:bg-primary/90" onClick={handleSearch}>
                    <Search className="mr-2 h-4 w-4" />
                    Show Properties
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button className="h-12 md:hidden flex-1 rounded-xl shadow-lg" onClick={handleSearch}>
              <Search className="mr-2 h-5 w-5" /> Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
