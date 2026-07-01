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

/**
 * Search and Filter component.
 * Features a definitively restored MapPin icon and a budget range starting from 0 to 10 Cr.
 */
export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  
  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState<'rental' | 'sale'>('sale');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(100000000); // Default 10 Cr for Buy
  const [mounted, setMounted] = useState(false);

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
    } else if (mode) {
      setListingType(mode);
      if (price) setMaxPrice(parseInt(price));
    } else {
      // On homepage (Buy page), default to sale and 10 Cr
      setListingType('sale');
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
    
    // Redirect to homepage if searching for "Sale" while on the rent page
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

  const currentMaxLimit = listingType === 'rental' ? 400000 : 100000000;
  const currentStep = listingType === 'rental' ? 5000 : 1000000; 

  return (
    <div className="w-full rounded-[2rem] bg-card/80 backdrop-blur-xl p-3 md:p-4 shadow-2xl border border-white/10 ring-1 ring-black/5 animate-in fade-in slide-in-from-top-4 duration-700">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <div className="relative w-full md:flex-1 group">
            {/* DEFINITELY RESTORED MAP PIN ICON */}
            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-primary z-10 transition-transform group-hover:scale-110 duration-300" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code (Press Enter to search)"
              className="pl-11 h-14 text-lg rounded-2xl focus-visible:ring-primary/50 bg-background/50 border-white/5 hover:border-primary/30 transition-all shadow-inner"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground hidden md:block opacity-50" />
          </div>
          
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-14 w-full md:w-auto px-8 border-2 rounded-2xl hover:bg-primary/5 hover:border-primary/40 transition-all font-bold">
                  <SlidersHorizontal className="mr-2 h-5 w-5 text-primary" />
                  Advanced
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-80 p-5 rounded-[2rem] shadow-2xl border-white/10 bg-card/95 backdrop-blur-2xl" align="end">
                <div className="space-y-6">
                  <div>
                    <DropdownMenuLabel className="px-0 mb-3 flex items-center gap-2 text-sm uppercase tracking-widest font-black text-muted-foreground">
                       <Tag className="h-4 w-4 text-primary" />
                       Mode
                    </DropdownMenuLabel>
                    <Tabs value={listingType} onValueChange={handleModeChange} className="w-full">
                      <TabsList className="grid w-full grid-cols-2 bg-muted/50 p-1 rounded-xl h-11">
                        <TabsTrigger value="rental" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-md font-bold">Rent</TabsTrigger>
                        <TabsTrigger value="sale" className="rounded-lg data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-md font-bold">Buy</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <DropdownMenuSeparator className="bg-white/5" />

                  <div>
                    <DropdownMenuLabel className="px-0 flex items-center justify-between mb-2">
                      <span className="text-sm uppercase tracking-widest font-black text-muted-foreground">Budget</span>
                      <span className="text-primary font-black bg-primary/10 px-3 py-1 rounded-full text-xs">Up to {formatPrice(maxPrice)}</span>
                    </DropdownMenuLabel>
                    <div className="flex items-center gap-4 pt-4 pb-2">
                      <IndianRupee className="h-5 w-5 text-primary opacity-80" />
                      <Slider 
                        value={[maxPrice]} 
                        max={currentMaxLimit} 
                        min={0}
                        step={currentStep} 
                        className="flex-1" 
                        onValueChange={(val) => setMaxPrice(val[0])}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground uppercase font-black opacity-70 mt-2 px-1">
                      <span>₹0</span>
                      <span>{listingType === 'rental' ? '4 Lakh' : '10 Cr'}</span>
                    </div>
                  </div>

                  <DropdownMenuSeparator className="bg-white/5" />
                  
                  <div>
                    <DropdownMenuLabel className="px-0 mb-3 text-sm uppercase tracking-widest font-black text-muted-foreground">Property Type</DropdownMenuLabel>
                    <div className="grid grid-cols-1 gap-2">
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
                          className="capitalize py-3 px-3 rounded-xl hover:bg-primary/5 focus:bg-primary/10 transition-colors"
                        >
                          <Building2 className="mr-3 h-4 w-4 text-primary opacity-60" />
                          <span className="font-bold text-sm">{type}</span>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full mt-4 rounded-2xl h-12 font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all bg-primary hover:bg-primary/90" onClick={handleSearch}>
                    <Search className="mr-2 h-5 w-5" />
                    Apply Changes
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button className="h-14 md:hidden flex-1 rounded-2xl bg-primary hover:bg-primary/90 font-black shadow-lg" onClick={handleSearch}>
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
