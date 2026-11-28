'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import {
  Search,
  MapPin,
  Loader2,
  X,
  LocateFixed,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ApPostOffice {
  name: string;
  branchType: string;
  block: string;
  district: string;
  state: string;
  pincode: string;
}

interface SearchedPinState {
  office: ApPostOffice;
  coords: { lat: number; lng: number };
}

/**
 * Floating Andhra Pradesh Pincode & Village Search overlay for #property-map.
 * Portals into #property-map so all 19 locked map/geolocation files remain 100% untouched.
 * Uses the existing `focus_map_property` CustomEvent to pan the map without mutating live GPS state.
 */
export function ApPincodeSearch() {
  const pathname = usePathname();
  const [mapHost, setMapHost] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [postOffices, setPostOffices] = useState<ApPostOffice[]>([]);
  const [searchedPin, setSearchedPin] = useState<SearchedPinState | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Locate #property-map container on map routes (/ or /rent) without modifying map components
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const findHost = () => {
      const el = document.getElementById('property-map');
      setMapHost(el);
    };

    findHost();
    const observer = new MutationObserver(findHost);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
    };
  }, [pathname]);

  const panMapToCoords = useCallback((lat: number, lng: number) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('focus_map_property', {
        detail: { coords: { lat, lng } },
      })
    );
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) {
      setErrorMsg('Enter a 6-digit AP PIN code or village name.');
      return;
    }

    const isDigits = /^\d+$/.test(trimmed);
    if (isDigits && !/^\d{6}$/.test(trimmed)) {
      setErrorMsg('PIN code must be exactly 6 digits (e.g., 520001).');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setShowDropdown(false);

    try {
      const res = await fetch(`/api/pincode-lookup?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Could not find that Andhra Pradesh location.');
        setPostOffices([]);
        setSearchedPin(null);
        return;
      }

      const offices: ApPostOffice[] = data.postOffices || [];
      const selected: ApPostOffice = data.selected || offices[0];
      const coords = data.coords;

      setPostOffices(offices);
      if (selected && coords) {
        setSearchedPin({ office: selected, coords });
        panMapToCoords(coords.lat, coords.lng);
        if (offices.length > 1) {
          setShowDropdown(true);
        }
      }
    } catch {
      setErrorMsg('Network error looking up PIN code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectPostOffice = async (office: ApPostOffice) => {
    setIsLoading(true);
    setErrorMsg(null);
    setShowDropdown(false);

    try {
      const params = new URLSearchParams({
        action: 'geocode',
        village: office.name,
        district: office.district,
        pincode: office.pincode,
      });
      const res = await fetch(`/api/pincode-lookup?${params.toString()}`);
      const data = await res.json();

      if (!res.ok || !data.coords) {
        setErrorMsg(data.error || 'Could not resolve coordinates for this village.');
        return;
      }

      setSearchedPin({ office, coords: data.coords });
      panMapToCoords(data.coords.lat, data.coords.lng);
    } catch {
      setErrorMsg('Failed to geocode selected village.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetToMyLocation = () => {
    setSearchedPin(null);
    setPostOffices([]);
    setErrorMsg(null);
    setQuery('');
    setShowDropdown(false);

    // Read-only lookup of user's preserved live GPS coordinates
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('detected_coords');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
            panMapToCoords(parsed.lat, parsed.lng);
          }
        }
      } catch {}
    }
  };

  if (!mapHost) return null;

  return createPortal(
    <>
      {/* ── Top-Left AP Pincode / Village Search Bar Overlay ───────────────── */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-[1000] w-[calc(100%-7.5rem)] max-w-xs sm:max-w-sm pointer-events-auto">
        <form
          onSubmit={handleSearch}
          className="flex items-center gap-1.5 rounded-2xl bg-black/80 backdrop-blur-xl border border-white/15 px-3 py-1 min-h-[44px] shadow-2xl"
        >
          <MapPin className="h-4 w-4 text-amber-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="AP PIN (520001) or Village..."
            aria-label="Search Andhra Pradesh PIN code or village"
            className="w-full bg-transparent text-base sm:text-sm text-white placeholder:text-white/50 focus:outline-none py-1.5"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setErrorMsg(null);
              }}
              aria-label="Clear pincode input"
              className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-white/60 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="shrink-0 rounded-xl bg-primary px-3 min-h-[36px] py-1.5 text-xs font-black uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-60 transition-opacity flex items-center gap-1"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            <span className="hidden xs:inline">Go</span>
          </button>
        </form>

        {/* Inline Validation / State Error Message */}
        {errorMsg && (
          <div className="mt-1.5 flex items-start gap-2 rounded-xl bg-rose-950/90 backdrop-blur-md border border-rose-500/40 px-3 py-2 text-[11px] text-rose-200 shadow-xl">
            <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Multi-Village / Post Office Selector Pills */}
        {postOffices.length > 1 && (
          <div className="mt-1.5 rounded-2xl bg-black/85 backdrop-blur-xl border border-white/15 p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowDropdown((prev) => !prev)}
              className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300 px-1 pb-1"
            >
              <span>
                {postOffices.length} Villages / Post Offices in PIN{' '}
                {postOffices[0]?.pincode}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  showDropdown && 'rotate-180'
                )}
              />
            </button>
            {showDropdown && (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                {postOffices.map((po) => {
                  const isActive =
                    searchedPin?.office.name === po.name &&
                    searchedPin?.office.pincode === po.pincode;
                  return (
                    <button
                      key={`${po.name}-${po.pincode}`}
                      type="button"
                      onClick={() => handleSelectPostOffice(po)}
                      className={cn(
                        'min-h-[36px] px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors border',
                        isActive
                          ? 'bg-amber-500 text-black border-amber-400'
                          : 'bg-white/10 text-white/85 border-white/10 hover:bg-white/20'
                      )}
                    >
                      {po.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Distinct "Searched Location" Center Pin & Popup (Separate from Live GPS Blue Dot) ── */}
      {searchedPin && (
        <>
          <div className="pointer-events-none absolute inset-0 z-[999] flex items-center justify-center">
            <div className="relative -translate-y-4 flex flex-col items-center">
              <div className="pointer-events-auto mb-1.5 rounded-2xl bg-white text-slate-900 px-3.5 py-2.5 shadow-2xl border border-amber-400/60 min-w-[190px] max-w-[calc(100vw-3rem)] sm:max-w-[260px]">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-[9px] font-black uppercase tracking-wider text-amber-600">
                    Searched Location
                  </span>
                  <button
                    type="button"
                    onClick={handleResetToMyLocation}
                    aria-label="Close searched location"
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-xs font-extrabold leading-tight truncate">
                  {searchedPin.office.name}
                </p>
                <p className="text-[10px] text-slate-600 font-medium truncate">
                  {searchedPin.office.district}
                  {searchedPin.office.pincode ? ` • ${searchedPin.office.pincode}` : ''}
                </p>
                <button
                  type="button"
                  onClick={handleResetToMyLocation}
                  className="mt-2 w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 py-1.5 text-[11px] font-bold hover:bg-slate-800 transition-colors"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-sky-400" />
                  Reset to My Location
                </button>
              </div>
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-black shadow-lg ring-4 ring-amber-400/35">
                <MapPin className="h-4 w-4 stroke-[2.5]" />
              </div>
            </div>
          </div>
        </>
      )}
    </>,
    mapHost
  );
}
