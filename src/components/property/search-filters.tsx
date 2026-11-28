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
import { propertyTypes, bhkTypes } from '@/lib/data-options';
import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parseSearchCommand, formatIndianCurrency } from '@/lib/search-parser';
import { cn } from '@/lib/utils';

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
  
  const isRentMode = pathname === '/rent';
  const [searchInput, setSearchInput] = useState('');
  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState<'rental' | 'sale'>(isRentMode ? 'rental' : 'sale');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(isRentMode ? 500000 : 100000000); 
  const [mounted, setMounted] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Sync state from URL parameters on load or URL changes
  useEffect(() => {
    setMounted(true);
    const q = searchParams.get('q');
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    const maxP = searchParams.get('maxPrice');
    const minP = searchParams.get('minPrice');
    const mode = searchParams.get('mode') as 'rental' | 'sale' | null;
    
    if (q) setSearchInput(q);
    else if (loc) setSearchInput(loc);

    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(',').filter(Boolean));
    if (minP) setMinPrice(parseInt(minP, 10));
    else setMinPrice(0);
    
    if (pathname === '/rent' || mode === 'rental') {
      setListingType('rental');
      if (maxP) setMaxPrice(parseInt(maxP, 10));
      else setMaxPrice(500000);
    } else {
      setListingType('sale');
      if (maxP) setMaxPrice(parseInt(maxP, 10));
      else setMaxPrice(100000000);
    }

    const handleLocationDetected = (e: Event) => {
      const { name } = (e as CustomEvent).detail;
      setLocation(name);
      setSearchInput(name);
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, [searchParams, pathname]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchInput(val);
  };

  const handleLocateMe = () => {
    setIsLocating(true);

    const applyResolvedLocation = (locName: string, area: string, lat: number, lng: number) => {
      setLocation(area);
      setSearchInput(area);
      localStorage.setItem('detected_location', locName);
      localStorage.setItem('detected_coords', JSON.stringify({ lat, lng }));

      window.dispatchEvent(
        new CustomEvent('location_detected', {
          detail: {
            name: locName,
            area,
            coords: { lat, lng },
          },
        })
      );

      // Trigger search with detected location so listings and map immediately filter!
      const params = new URLSearchParams(searchParams.toString());
      params.set('location', area);
      params.delete('q');
      params.set('mode', listingType);
      router.push(`${pathname}?${params.toString()}`);

      toast({ title: 'Location Detected', description: `Searching properties near ${area}` });
    };

    const fallbackToIP = async () => {
      try {
        const res = await fetch('/api/ip-location');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.coords) {
            applyResolvedLocation(data.name, data.area || 'Bhimavaram', data.coords.lat, data.coords.lng);
            return;
          }
        }
      } catch (e) {
        console.warn('IP fallback failed:', e);
      }
      applyResolvedLocation('Bhimavaram, West Godavari - 534201', 'Bhimavaram', 16.5449, 81.5212);
    };

    const processPosition = async (latitude: number, longitude: number) => {
      try {
        const res = await fetch(`/api/reverse-geocode?lat=${latitude}&lng=${longitude}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            const area = data.area || data.district || 'Current Location';
            applyResolvedLocation(data.name, area, latitude, longitude);
            return;
          }
        }
        await fallbackToIP();
      } catch (e) {
        await fallbackToIP();
      } finally {
        setIsLocating(false);
      }
    };

    if (typeof window === 'undefined' || !navigator.geolocation) {
      fallbackToIP().finally(() => setIsLocating(false));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => processPosition(pos.coords.latitude, pos.coords.longitude),
      async () => {
        await fallbackToIP();
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 60000 }
    );
  };

  const handleModeChange = (val: string) => {
    const newMode = val as 'rental' | 'sale';
    setListingType(newMode);
    setMinPrice(0);
    if (newMode === 'rental') {
      setMaxPrice(500000);
      if (pathname !== '/rent') router.push('/rent');
    } else {
      setMaxPrice(100000000);
      if (pathname !== '/') router.push('/');
    }
  };

  const handleSearch = useCallback(() => {
    const parsed = parseSearchCommand(searchInput);

    // If searchInput has a recognized location, use it. Otherwise fallback to state location.
    const finalLocation = parsed.location || location;
    const finalMinPrice = parsed.minPrice !== null ? parsed.minPrice : minPrice;
    const finalMaxPrice = parsed.maxPrice !== null ? parsed.maxPrice : maxPrice;
    const combinedTypes = Array.from(new Set([...selectedTypes, ...parsed.types]));

    const params = new URLSearchParams();
    if (searchInput.trim()) params.set('q', searchInput.trim());
    if (finalLocation.trim()) params.set('location', finalLocation.trim());
    if (combinedTypes.length > 0) params.set('types', combinedTypes.join(','));
    if (finalMinPrice > 0) params.set('minPrice', finalMinPrice.toString());
    params.set('mode', listingType);
    params.set('maxPrice', finalMaxPrice.toString());
    
    let targetPath = pathname;
    if (pathname === '/rent' && listingType === 'sale') targetPath = '/';
    if (pathname === '/' && listingType === 'rental') targetPath = '/rent';

    setDropdownOpen(false);
    router.push(`${targetPath}?${params.toString()}`);
  }, [searchInput, location, selectedTypes, minPrice, maxPrice, listingType, router, pathname]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setLocation('');
    setSelectedTypes([]);
    setMinPrice(0);
    setMaxPrice(listingType === 'rental' ? 500000 : 100000000);
    setDropdownOpen(false);
    const targetPath = pathname === '/rent' ? '/rent' : '/';
    router.push(targetPath);
  };

  if (!mounted) return null;

  const currentMaxLimit = listingType === 'rental' ? 500000 : 100000000;
  const currentStep = listingType === 'rental' ? 1000 : 1000000;

  const isCustomPrice = minPrice > 0 || maxPrice < currentMaxLimit;
  const isCustomListingType = isRentMode ? listingType === 'sale' : listingType === 'rental';
  const activeFiltersCount =
    (isCustomPrice ? 1 : 0) +
    selectedTypes.length +
    (isCustomListingType ? 1 : 0);

  return (
    <div
      className="w-full rounded-2xl bg-card/95 backdrop-blur-md p-3 shadow-lg border border-border/60 transition-all duration-300"
    >
      <div className="flex flex-col gap-2.5">
        {/* Quick Mode Switch Tabs with Clean Neutral Colors */}
        <div className="flex items-center px-1">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/40">
            <button
              type="button"
              onClick={() => handleModeChange('rental')}
              className={cn(
                'px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors [transform:none] select-none',
                listingType === 'rental'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              Rent
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('sale')}
              className={cn(
                'px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors [transform:none] select-none',
                listingType === 'sale'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              Buy
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 md:flex-row">
          <div className="relative w-full md:flex-1">
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-accent/20 text-accent transition-colors z-10 disabled:opacity-50 cursor-pointer"
              title="Detect my current location"
            >
              {isLocating ? <Loader className="h-4 w-4 animate-spin text-accent" /> : <MapPin className="h-4 w-4 text-accent" />}
            </button>
            <Input
              type="text"
              placeholder="Search by city, locality, or BHK..."
              className="pl-10 pr-10 h-11 sm:h-12 rounded-xl border-2 border-transparent bg-muted/30 focus-visible:border-primary/50 transition-all font-medium text-xs sm:text-sm"
              value={searchInput}
              onChange={handleInputChange}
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
            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-11 sm:h-12 flex-1 md:w-auto px-4 sm:px-6 rounded-xl border-2 border-border/60 hover:border-primary/50 hover:bg-muted/50 transition-colors [transform:none] relative text-xs sm:text-sm font-bold">
                  <SlidersHorizontal className="mr-2 h-4 w-4 text-primary" />
                  Filters
                  {activeFiltersCount > 0 && (
                    <span className="ml-2 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-primary text-[10px] font-black text-primary-foreground">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="bottom"
                sideOffset={10}
                align="end"
                avoidCollisions={true}
                collisionPadding={12}
                className="w-[calc(100vw-2rem)] sm:w-[26rem] max-h-[82vh] overflow-y-auto p-4 sm:p-5 rounded-2xl shadow-2xl border border-border bg-popover text-popover-foreground z-[1000] [transform:none]"
              >
                <div className="space-y-4">
                  <div>
                    <DropdownMenuLabel className="px-0 text-xs uppercase tracking-widest text-muted-foreground mb-2">Listing Type</DropdownMenuLabel>
                    <Tabs value={listingType} onValueChange={handleModeChange} className="w-full">
                      <TabsList className="grid w-full grid-cols-2 bg-muted/50 p-1">
                        <TabsTrigger value="rental" className="data-[state=active]:bg-background [transform:none]">Rent</TabsTrigger>
                        <TabsTrigger value="sale" className="data-[state=active]:bg-background [transform:none]">Buy</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>

                  <DropdownMenuSeparator />

                  {/* PRICE RANGE CONTROLS */}
                  <div>
                    <DropdownMenuLabel className="px-0 text-xs uppercase tracking-widest text-muted-foreground mb-2">Budget Range</DropdownMenuLabel>

                    <div className="space-y-3 pt-2">
                      <div>
                        <div className="flex justify-between text-[11px] font-bold mb-1">
                          <span className="text-muted-foreground">Min Price:</span>
                          <span className="text-primary font-black">{formatIndianCurrency(minPrice, true)}</span>
                        </div>
                        <Slider 
                          value={[minPrice]} 
                          max={currentMaxLimit} 
                          min={0}
                          step={currentStep} 
                          onValueChange={(val) => {
                            const v = val[0];
                            setMinPrice(v);
                            if (v > maxPrice) setMaxPrice(v);
                          }}
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] font-bold mb-1">
                          <span className="text-muted-foreground">Max Price:</span>
                          <span className="text-primary font-black">{formatIndianCurrency(maxPrice, true)}</span>
                        </div>
                        <Slider 
                          value={[maxPrice]} 
                          max={currentMaxLimit} 
                          min={0}
                          step={currentStep} 
                          onValueChange={(val) => {
                            const v = val[0];
                            setMaxPrice(v);
                            if (v < minPrice) setMinPrice(v);
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between p-2.5 rounded-xl bg-muted/50 border border-border/40">
                      <div className="flex flex-col">
                        <span className="text-[10px] text-muted-foreground font-black uppercase">Active Filter</span>
                        <span className="text-xs font-black text-primary">
                          {minPrice > 0 ? formatIndianCurrency(minPrice, true) : 'Rs. 0'} – {formatIndianCurrency(maxPrice, true)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DropdownMenuSeparator />

                  {/* BHK CONFIGURATION */}
                  <div>
                    <DropdownMenuLabel className="px-0 text-xs uppercase tracking-widest text-muted-foreground mb-2">BHK Configuration</DropdownMenuLabel>
                    <div className="grid grid-cols-2 gap-1.5">
                      {bhkTypes.map((bhk) => {
                        const isChecked = selectedTypes.includes(bhk);
                        return (
                          <button
                            key={bhk}
                            type="button"
                            onClick={() => {
                              if (isChecked) {
                                setSelectedTypes(selectedTypes.filter((t) => t !== bhk));
                              } else {
                                setSelectedTypes([...selectedTypes, bhk]);
                              }
                            }}
                            className={cn(
                              "flex items-center justify-center py-2 px-3 rounded-lg text-xs font-bold border transition-colors [transform:none] select-none cursor-pointer",
                              isChecked
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-muted/40 hover:bg-muted hover:text-foreground text-foreground border-border/60 hover:border-border"
                            )}
                          >
                            {bhk}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <DropdownMenuSeparator />
                  
                  {/* PROPERTY TYPE */}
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
                          className="capitalize py-2 rounded-lg cursor-pointer transition-colors [transform:none]"
                        >
                          <div className="flex items-center text-xs font-bold text-foreground">
                            {propertyTypeIcons[type]}
                            {type}
                          </div>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 rounded-xl h-11 text-xs font-bold uppercase [transform:none] hover:bg-muted hover:text-foreground transition-colors"
                      onClick={handleResetFilters}
                    >
                      Clear
                    </Button>
                    <Button
                      className="flex-1 rounded-xl h-11 shadow-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black uppercase [transform:none] transition-colors"
                      onClick={handleSearch}
                    >
                      <Search className="mr-1.5 h-4 w-4" />
                      Apply
                    </Button>
                  </div>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              className="h-11 sm:h-12 flex-1 md:flex-initial px-4 sm:px-6 rounded-xl shadow-lg font-black uppercase text-xs tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 transition-colors [transform:none]"
              onClick={handleSearch}
            >
              <Search className="mr-2 h-4 w-4" /> Search
            </Button>
          </div>
        </div>
      </div>

    </div>
  );
}

