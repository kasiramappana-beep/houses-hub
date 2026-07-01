'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, Search, IndianRupee, Building2, Tag, MapPin } from 'lucide-react';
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

/**
 * Search and Filter component for the homepage and rental page.
 * Synchronized with the Global Header location detection.
 * Now includes a Rent/Sale toggle with contextual price ranges.
 */
export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();
  
  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState<'rental' | 'sale'>('rental');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(400000); // Default 4 Lakh for Rent
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    const price = searchParams.get('maxPrice');
    const mode = searchParams.get('mode') as 'rental' | 'sale' | null;
    
    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(','));
    
    // Default to 'rental' if we are on the /rent page
    if (pathname === '/rent') {
        setListingType('rental');
        if (price) setMaxPrice(parseInt(price));
        else setMaxPrice(400000);
    } else if (mode) {
      setListingType(mode);
      if (price) setMaxPrice(parseInt(price));
    } else {
      setListingType('rental');
      setMaxPrice(400000);
    }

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
    // Adjust default max price based on mode
    if (newMode === 'rental') {
      setMaxPrice(400000);
    } else {
      setMaxPrice(20000000); // Start at 2 Cr for Buy mode default, range goes to 10 Cr
    }
  };

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));
    params.set('mode', listingType);
    params.set('maxPrice', maxPrice.toString());
    
    // If we switch to Sale while on /rent, go to home
    // If we are on home, stay on home.
    const targetPath = (pathname === '/rent' && listingType === 'sale') ? '/' : pathname;
    
    router.push(`${targetPath}?${params.toString()}`);
  }, [location, selectedTypes, maxPrice, listingType, router, pathname]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const formatPrice = (value: number) => {
    if (value >= 10000000) return `${(value / 10000000).toFixed(1)} Cr`;
    if (value >= 100000) return `${(value / 100000).toFixed(1)} Lakh`;
    if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
    return value.toLocaleString('en-IN');
  };

  if (!mounted) return null;

  // Optimized for user request: Rent 0-4 Lakh, Sale up to 10 Crore
  const currentMaxLimit = listingType === 'rental' ? 400000 : 100000000;
  const currentStep = listingType === 'rental' ? 5000 : 1000000; // 10 Lakh steps for Sale mode

  return (
    <div className="w-full rounded-xl bg-card p-4 shadow-2xl border border-border/50">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code (Press Enter to search)"
              className="pl-10 h-12 text-lg focus-visible:ring-primary"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground hidden md:block" />
          </div>
          
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-12 w-full md:w-auto px-6 border-2">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-80 p-4" align="end">
                <div className="space-y-4">
                  <div>
                    <DropdownMenuLabel className="px-0 mb-3 flex items-center gap-2">
                       <Tag className="h-4 w-4 text-primary" />
                       Listing Type
                    </DropdownMenuLabel>
                    <Tabs value={listingType} onValueChange={handleModeChange} className="w-full">
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="rental">Rent</TabsTrigger>
                        <TabsTrigger value="sale">Sale</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <DropdownMenuSeparator />

                  <div>
                    <DropdownMenuLabel className="px-0 flex items-center justify-between">
                      <span>Max Budget</span>
                      <span className="text-primary font-bold">{formatPrice(maxPrice)}</span>
                    </DropdownMenuLabel>
                    <div className="flex items-center gap-3 pt-4 pb-2">
                      <IndianRupee className="h-4 w-4 text-muted-foreground" />
                      <Slider 
                        value={[maxPrice]} 
                        max={currentMaxLimit} 
                        min={listingType === 'rental' ? 0 : 500000}
                        step={currentStep} 
                        className="flex-1" 
                        onValueChange={(val) => setMaxPrice(val[0])}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground uppercase font-bold">
                      <span>{listingType === 'rental' ? '0' : '5L'}</span>
                      <span>{listingType === 'rental' ? '4 Lakh' : '10 Cr'}</span>
                    </div>
                  </div>

                  <DropdownMenuSeparator />
                  
                  <div>
                    <DropdownMenuLabel className="px-0 mb-2">Property Type</DropdownMenuLabel>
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
                          <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                          {type}
                        </DropdownMenuCheckboxItem>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full mt-2" onClick={handleSearch}>
                    Apply Filters
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </div>
  );
}
