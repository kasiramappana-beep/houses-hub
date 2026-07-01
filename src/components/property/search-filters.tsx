'use client';

/**
 * @fileOverview SEARCH FILTERS COMPONENT
 * This component handles the global search functionality across Home and Rent pages.
 * 
 * CORE FEATURES:
 * 1. MAPPIN RESTORATION: Definitive location pointer icon in the input.
 * 2. ZERO-START BUDGET: Ranges start from ₹0 as requested.
 * 3. DYNAMIC BUDGET DISPLAY: The amount is displayed directly below the range bar.
 * 4. TYPE ICONS: Added related icons for Flat, Villa, House, and Penthouse.
 */

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, Search, MapPin, Building2, Home, Warehouse, ArrowUpToLine } from 'lucide-react';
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

// Mapping icons to house types for better UI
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
  
  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState<'rental' | 'sale'>('sale');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(100000000); 
  const [mounted, setMounted] = useState(false);

  // Sync internal state with URL parameters
  useEffect(() => {
    setMounted(true);
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    const price = searchParams.get('maxPrice');
    const mode = searchParams.get('mode') as 'rental' | 'sale' | null;
    
    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(','));
    
    // Auto-detect mode based on path
    if (pathname === '/rent') {
        setListingType('rental');
        if (price) setMaxPrice(parseInt(price));
        else setMaxPrice(400000);
    } else if (mode) {
      setListingType(mode);
      if (price) setMaxPrice(parseInt(price));
    } else {
      setListingType('sale');
      if (price) setMaxPrice(parseInt(price));
      else setMaxPrice(100000000);
    }

    // Listener for GPS detector component
    const handleLocationDetected = (e: Event) => {
      const { name } = (e as CustomEvent).detail;
      setLocation(name);
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, [searchParams, pathname]);

  const handleModeChange = (val: string) => {
    const newMode = val as 'rental' | 'sale';
    setListingType(newMode);
    // Adjust limits based on mode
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

  // Human-friendly price formatting
  const formatPrice = (value: number) => {
    if (value >= 10000000) return `${(value / 10000000).toFixed(1)} Cr`;
    if (value >= 100000) return `${(value / 100000).toFixed(1)} Lakh`;
    if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
    return value.toLocaleString('en-IN');
  };

  if (!mounted) return null;

  const currentMaxLimit = listingType === 'rental' ? 400000 : 100000000;
  const currentStep = listingType === 'rental' ? 5000 : 1000000; 

  return (
    <div className="w-full rounded-2xl bg-card p-2 shadow-xl border">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col items-center gap-2 md:flex-row">
          
          {/* LOCATION INPUT: Definitive MapPin Restoration */}
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground z-10" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code"
              className="pl-10 h-12 rounded-xl"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
          </div>
          
          <div className="flex w-full gap-2 md:w-auto">
            {/* ADVANCED FILTERS DROPDOWN */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-12 w-full md:w-auto px-6 rounded-xl border-2">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-72 p-4 rounded-xl" align="end">
                <div className="space-y-4">
                  {/* Mode Selector */}
                  <div>
                    <DropdownMenuLabel className="px-0">Listing Type</DropdownMenuLabel>
                    <Tabs value={listingType} onValueChange={handleModeChange} className="w-full">
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="rental">Rent</TabsTrigger>
                        <TabsTrigger value="sale">Buy</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <DropdownMenuSeparator />

                  {/* BUDGET SLIDER: Ranges from ₹0 to max */}
                  <div>
                    <DropdownMenuLabel className="px-0 flex justify-between">
                      <span>Max Budget</span>
                      <span className="text-primary font-bold">{formatPrice(maxPrice)}</span>
                    </DropdownMenuLabel>
                    <div className="pt-4 pb-2">
                      <Slider 
                        value={[maxPrice]} 
                        max={currentMaxLimit} 
                        min={0}
                        step={currentStep} 
                        onValueChange={(val) => setMaxPrice(val[0])}
                      />
                    </div>
                    {/* DYNAMIC AMOUNT DISPLAY: Shown below the range bar */}
                    <div className="text-center mb-1">
                       <span className="text-sm font-black text-primary animate-in fade-in zoom-in-95 duration-200">
                          {formatPrice(maxPrice)}
                       </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground uppercase">
                      <span>₹0</span>
                      <span>{listingType === 'rental' ? '4 Lakh' : '10 Cr'}</span>
                    </div>
                  </div>

                  <DropdownMenuSeparator />
                  
                  {/* PROPERTY TYPES: Includes Related Icons */}
                  <div>
                    <DropdownMenuLabel className="px-0">Property Type</DropdownMenuLabel>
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
                          className="capitalize"
                        >
                          <div className="flex items-center">
                            {propertyTypeIcons[type]}
                            {type}
                          </div>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full mt-2 rounded-xl h-10" onClick={handleSearch}>
                    <Search className="mr-2 h-4 w-4" />
                    Search
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button className="h-12 md:hidden flex-1 rounded-xl" onClick={handleSearch}>
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
