'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  MapPin,
  Bell,
  Home,
  KeyRound,
  PlusCircle,
  CheckCircle2,
  Loader,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Check,
  Navigation,
  X,
  BellRing,
  MapPinOff,
  BellOff
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/common/logo';
import { useUser } from '@/firebase';

export type UserPurpose = 'buy' | 'rent' | 'sell';
export type LocationMode = 'while_using' | 'this_time' | 'denied';

const ONBOARDING_KEY = 'houses_hub_onboarding_completed';
const PURPOSE_KEY = 'houses_hub_purpose';
const LOCATION_MODE_KEY = 'houses_hub_location_mode';

export function WelcomeOnboardingModal() {
  const router = useRouter();
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Loading indicator for async actions
  const [isProcessing, setIsProcessing] = useState(false);
  const [detectedLocationName, setDetectedLocationName] = useState<string | null>(null);
  const { user, isUserLoading } = useUser();

  // Check on mount if onboarding is already completed (only show for signed-in users)
  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;
    if (isUserLoading || !user) return;

    const completed = localStorage.getItem(ONBOARDING_KEY);
    if (!completed) {
      // Delay for seamless presentation after sign in
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [user, isUserLoading]);

  // Listen for manual trigger event (e.g. from header "Set Goal & Preferences")
  useEffect(() => {
    const handleOpenEvent = () => {
      setStep(1);
      setIsOpen(true);
    };
    window.addEventListener('open_welcome_onboarding', handleOpenEvent);
    return () => window.removeEventListener('open_welcome_onboarding', handleOpenEvent);
  }, []);

  // Helper to reverse-geocode coordinates and broadcast to app
  const applyCoordinates = async (latitude: number, longitude: number, mode: LocationMode) => {
    const coords = { lat: latitude, lng: longitude };
    let areaName = 'Andhra Pradesh';
    let fullName = `Near ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;

    try {
      const res = await fetch(`/api/reverse-geocode?lat=${latitude}&lng=${longitude}`);
      if (res.ok) {
        const data = await res.json();
        fullName = data.name || (data.area ? `${data.area}, Andhra Pradesh` : fullName);
        areaName = data.area || fullName.split(',')[0]?.trim() || areaName;
      }
    } catch (e) {
      console.warn('Reverse geocode fallback:', e);
    }

    setDetectedLocationName(areaName);
    localStorage.setItem('detected_location', fullName);
    localStorage.setItem('detected_coords', JSON.stringify(coords));
    localStorage.setItem('detected_location_source', 'gps');
    localStorage.setItem(LOCATION_MODE_KEY, mode);

    // Broadcast event across app
    window.dispatchEvent(
      new CustomEvent('location_detected', {
        detail: { name: fullName, area: areaName, coords },
      })
    );

    toast({
      title: 'Location Verified',
      description: `Showing listings near ${areaName}.`,
    });
  };

  // Helper for IP location fallback
  const applyIpFallback = async () => {
    try {
      const res = await fetch('/api/ip-location');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.coords) {
          const areaName = data.name?.split(',')[0]?.trim() || 'Andhra Pradesh';
          setDetectedLocationName(areaName);
          localStorage.setItem('detected_location', data.name);
          localStorage.setItem('detected_coords', JSON.stringify(data.coords));
          localStorage.setItem('detected_location_source', 'ip');
          localStorage.setItem(LOCATION_MODE_KEY, 'denied');
          window.dispatchEvent(
            new CustomEvent('location_detected', {
              detail: { name: data.name, area: areaName, coords: data.coords },
            })
          );
        }
      }
    } catch (e) {}
  };

  // ── PAGE 1: LOCATION OPTIONS HANDLER ──
  const handleLocationChoice = async (choice: LocationMode) => {
    setIsProcessing(true);

    if (choice === 'denied') {
      await applyIpFallback();
      setIsProcessing(false);
      setStep(2); // Advance to Notifications
      return;
    }

    if (typeof window === 'undefined' || !navigator.geolocation) {
      await applyIpFallback();
      setIsProcessing(false);
      setStep(2);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await applyCoordinates(pos.coords.latitude, pos.coords.longitude, choice);
        setIsProcessing(false);
        setStep(2); // Advance to Notifications
      },
      async (err) => {
        console.warn('GPS denied or timeout:', err.message);
        await applyIpFallback();
        setIsProcessing(false);
        setStep(2); // Advance to Notifications
      },
      {
        enableHighAccuracy: choice === 'while_using',
        timeout: 10000,
        maximumAge: choice === 'this_time' ? 0 : 60000,
      }
    );
  };

  // ── PAGE 2: NOTIFICATIONS OPTIONS HANDLER ──
  const handleNotificationChoice = async (allow: boolean) => {
    setIsProcessing(true);

    if (allow && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          localStorage.setItem('houses_hub_notifications', 'granted');
          window.dispatchEvent(new Event('storage'));
          toast({
            title: 'Notifications Allowed 🔔',
            description: "You'll receive instant alerts for verified listings & price drops.",
          });
        } else {
          localStorage.setItem('houses_hub_notifications', 'denied');
          window.dispatchEvent(new Event('storage'));
        }
      } catch (e) {
        localStorage.setItem('houses_hub_notifications', 'denied');
        window.dispatchEvent(new Event('storage'));
      }
    } else {
      localStorage.setItem('houses_hub_notifications', 'denied');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage'));
      }
    }

    setIsProcessing(false);
    setStep(3); // Advance to Purpose
  };

  // ── PAGE 3: PURPOSE HANDLER & DESTINATION RENDER ──
  const handlePurposeSelect = (purpose: UserPurpose) => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    localStorage.setItem(PURPOSE_KEY, purpose);

    setIsOpen(false);

    const cachedLoc = typeof window !== 'undefined' ? (localStorage.getItem('detected_location') || detectedLocationName || '') : '';
    const cachedCoords = typeof window !== 'undefined' ? localStorage.getItem('detected_coords') : null;
    const area = detectedLocationName || cachedLoc.split(',')[0]?.trim();
    let coords = null;
    if (cachedCoords) {
      try { coords = JSON.parse(cachedCoords); } catch {}
    }

    // Re-broadcast so all open components (Header, Map, Property List) react immediately
    if (typeof window !== 'undefined' && (area || coords)) {
      window.dispatchEvent(
        new CustomEvent('location_detected', {
          detail: { name: cachedLoc, area: area, coords },
        })
      );
    }

    // Render corresponding page based on user choice
    if (purpose === 'rent') {
      router.push(`/rent${area ? `?location=${encodeURIComponent(area)}` : ''}`);
    } else if (purpose === 'sell') {
      router.push('/properties/new');
    } else {
      router.push(`/${area ? `?location=${encodeURIComponent(area)}` : ''}`);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    if (!localStorage.getItem(PURPOSE_KEY)) {
      localStorage.setItem(PURPOSE_KEY, 'buy');
    }
    setIsOpen(false);
  };

  if (!mounted) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) handleDismiss();
      else setIsOpen(true);
    }}>
      <DialogContent
        className="w-[94vw] max-w-md rounded-3xl sm:rounded-[2.5rem] p-5 sm:p-7 bg-card/95 backdrop-blur-2xl border-border/70 shadow-2xl overflow-hidden"
      >
        {/* Step Indicator & Back Navigation */}
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <div className="flex items-center gap-1.5">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => ((prev - 1) as 1 | 2 | 3))}
                disabled={isProcessing}
                className="p-1 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors mr-1"
                aria-label="Back to previous step"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
              Step {step} of 3
            </span>
          </div>

          {/* Dots Indicator */}
          <div className="flex items-center gap-1.5">
            <span className={cn("h-1.5 rounded-full transition-all duration-300", step === 1 ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30")} />
            <span className={cn("h-1.5 rounded-full transition-all duration-300", step === 2 ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30")} />
            <span className={cn("h-1.5 rounded-full transition-all duration-300", step === 3 ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30")} />
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════ */}
        {/* ── PAGE 1: LOCATION PERMISSION (3 OPTIONS) ────────────── */}
        {/* ═════════════════════════════════════════════════════════ */}
        {step === 1 && (
          <div className="space-y-5 py-2 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Visual Icon Header */}
            <div className="text-center space-y-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-primary shadow-lg shadow-primary/10 mb-1">
                <MapPin className="h-8 w-8 animate-bounce" />
              </div>
              <DialogTitle className="font-headline text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground leading-snug">
                Allow Houses Hub to access this device&apos;s location?
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                We use your location to highlight verified properties near you, calculate commute times, and show nearby Andhra Pradesh hubs.
              </DialogDescription>
            </div>

            {/* Three OS-Style Native Buttons */}
            <div className="space-y-2.5 pt-1">
              {/* Option 1: WHILE USING APP */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleLocationChoice('while_using')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-primary/40 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0 group-hover:scale-105 transition-transform">
                    <Navigation className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-foreground">
                      While using the app
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Recommended &bull; Keeps your local hub updated
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-primary group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Option 2: ONLY THIS TIME */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleLocationChoice('this_time')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border border-border/80 hover:border-primary/50 bg-card hover:bg-muted/40 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center text-foreground shrink-0 group-hover:scale-105 transition-transform">
                    <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground">
                      Only this time
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Single GPS fetch for this session
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Option 3: DON'T ALLOW */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleLocationChoice('denied')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border border-border/80 hover:border-destructive/40 bg-card hover:bg-destructive/5 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center text-muted-foreground shrink-0 group-hover:scale-105 transition-transform">
                    <MapPinOff className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground">
                      Don&apos;t allow
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Search locations manually without GPS
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

            {isProcessing && (
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary animate-pulse pt-1">
                <Loader className="h-4 w-4 animate-spin" />
                <span>Acquiring location coordinates...</span>
              </div>
            )}
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════ */}
        {/* ── PAGE 2: NOTIFICATIONS (ALLOW / DON'T ALLOW) ─────────── */}
        {/* ═════════════════════════════════════════════════════════ */}
        {step === 2 && (
          <div className="space-y-5 py-2 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Visual Icon Header */}
            <div className="text-center space-y-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-blue-500/10 border-2 border-blue-500/20 flex items-center justify-center text-blue-500 shadow-lg shadow-blue-500/10 mb-1">
                <BellRing className="h-8 w-8 animate-pulse" />
              </div>
              <DialogTitle className="font-headline text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground leading-snug">
                Houses Hub would like to send you notifications
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                Receive instant alerts for newly listed properties in your area, price reductions on saved homes, and messages from property owners.
              </DialogDescription>
            </div>

            {/* Mobile-Style Dialog Two Options */}
            <div className="space-y-2.5 pt-1">
              {/* Option 1: ALLOW */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleNotificationChoice(true)}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-primary/40 hover:border-primary bg-primary/10 hover:bg-primary/15 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0 group-hover:scale-105 transition-transform">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-foreground">
                      Allow
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Get real-time listing &amp; price alerts
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-primary group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Option 2: DON'T ALLOW */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleNotificationChoice(false)}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border border-border/80 hover:border-muted-foreground/40 bg-card hover:bg-muted/40 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center text-muted-foreground shrink-0 group-hover:scale-105 transition-transform">
                    <BellOff className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground">
                      Don&apos;t allow
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Browse quietly without notifications
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

            {isProcessing && (
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary animate-pulse pt-1">
                <Loader className="h-4 w-4 animate-spin" />
                <span>Configuring notification preferences...</span>
              </div>
            )}
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════ */}
        {/* ── PAGE 3: PURPOSE (BUY, RENT, SELL) & DESTINATION ────── */}
        {/* ═════════════════════════════════════════════════════════ */}
        {step === 3 && (
          <div className="space-y-4 py-1 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Visual Icon Header */}
            <div className="text-center space-y-1.5">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-md mb-1">
                <Sparkles className="h-7 w-7 text-primary" />
              </div>
              <DialogTitle className="font-headline text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground">
                What is your purpose today?
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground max-w-xs mx-auto">
                Choose what you want to do. We will immediately open that section for you:
              </DialogDescription>
            </div>

            {/* Three Big Purpose Action Cards */}
            <div className="space-y-2.5 pt-1">
              {/* Card 1: BUY */}
              <button
                type="button"
                onClick={() => handlePurposeSelect('buy')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-border/80 hover:border-primary hover:bg-primary/5 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-primary/15 flex items-center justify-center text-primary shrink-0 group-hover:scale-110 transition-transform">
                    <Home className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-headline text-base font-black uppercase tracking-tight text-foreground">
                        Buy
                      </h4>
                      <Badge variant="outline" className="text-[9px] font-bold uppercase tracking-wider py-0 px-2 border-primary/30 text-primary">
                        Sales
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Explore houses, flats, lands &amp; villas for sale
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-black uppercase tracking-wider text-primary">
                  <span className="hidden xs:inline">Open</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
                </div>
              </button>

              {/* Card 2: RENT */}
              <button
                type="button"
                onClick={() => handlePurposeSelect('rent')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-border/80 hover:border-primary hover:bg-primary/5 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 flex items-center justify-center text-cyan-500 shrink-0 group-hover:scale-110 transition-transform">
                    <KeyRound className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-headline text-base font-black uppercase tracking-tight text-foreground">
                        Rent
                      </h4>
                      <Badge variant="outline" className="text-[9px] font-bold uppercase tracking-wider py-0 px-2 border-cyan-500/30 text-cyan-500">
                        Rentals
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Find verified rental houses, flats &amp; apartments
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-black uppercase tracking-wider text-primary">
                  <span className="hidden xs:inline">Open</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
                </div>
              </button>

              {/* Card 3: SELL */}
              <button
                type="button"
                onClick={() => handlePurposeSelect('sell')}
                className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 border-border/80 hover:border-primary hover:bg-primary/5 transition-all duration-200 flex items-center justify-between group cursor-pointer shadow-sm hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-500 shrink-0 group-hover:scale-110 transition-transform">
                    <PlusCircle className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-headline text-base font-black uppercase tracking-tight text-foreground">
                        Sell
                      </h4>
                      <Badge variant="outline" className="text-[9px] font-bold uppercase tracking-wider py-0 px-2 border-emerald-500/30 text-emerald-500">
                        Owner
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Post your property listing to reach verified buyers
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-black uppercase tracking-wider text-primary">
                  <span className="hidden xs:inline">Open</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1.5 transition-transform" />
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Footer info & skip */}
        <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
          <button
            type="button"
            onClick={handleDismiss}
            className="text-[11px] font-bold text-muted-foreground hover:text-foreground transition-colors hover:underline"
          >
            Skip for now &amp; Browse
          </button>
          <span className="text-[10px] opacity-70">
            Houses Hub &bull; Andhra Pradesh
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
