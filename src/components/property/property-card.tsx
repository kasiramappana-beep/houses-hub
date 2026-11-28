'use client';

/**
 * @fileOverview PROPERTY CARD COMPONENT
 * Renders the visual representation for Sale and Rental listings.
 * Updated for Step 2 Schema Compliance (propertyId, configuration, registrationType).
 * Features: Anchor IDs, dynamic glowing highlight, video tour player, rounded image corners, and 3s hover image scrolling.
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import type { Property, User } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import {
  MapPin,
  BedDouble,
  Car,
  Scaling,
  ArrowUpRight,
  Play,
  Film,
  Navigation
} from 'lucide-react';
import { formatIndianCurrency } from '@/lib/search-parser';
import { cn } from '@/lib/utils';
import { WishlistButton } from '@/components/property/wishlist-button';

type PropertyCardProps = {
  property: Property;
};

const DEFAULT_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=1080';

export function PropertyCard({ property }: PropertyCardProps) {
  const firestore = useFirestore();
  const cardPropertyId = property.propertyId || property.id;
  const [isHighlighted, setIsHighlighted] = useState(false);

  // Video tour states
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const videoUrl = (property as any).videoUrl || '';

  // Resolve all images available for this property
  const allImageIds = (property.imageIds && property.imageIds.length > 0)
    ? property.imageIds
    : [DEFAULT_FALLBACK_IMAGE];

  const resolvedImages = allImageIds.map((id) => {
    const placeholder = PlaceHolderImages.find((p) => p.id === id);
    return {
      url: placeholder ? placeholder.imageUrl : (id || DEFAULT_FALLBACK_IMAGE),
      hint: placeholder ? placeholder.imageHint : 'property',
    };
  });

  const cardRef = useRef<HTMLDivElement>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isCenterInView, setIsCenterInView] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile or touch viewport
  useEffect(() => {
    const checkMobile = () => {
      if (typeof window === 'undefined') return;
      const mobileQuery = window.matchMedia('(max-width: 768px)').matches ||
        window.matchMedia('(hover: none)').matches;
      setIsMobile(mobileQuery);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Track when card is in the vertical center of the screen on mobile
  // Uses IntersectionObserver with center-band margins for zero-jank, 60fps smooth scrolling
  useEffect(() => {
    if (!isMobile || !cardRef.current) {
      setIsCenterInView(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsCenterInView(entry.isIntersecting);
        }
      },
      {
        // Intersects only when the card overlaps the middle 20% vertical band of the screen
        rootMargin: '-40% 0px -40% 0px',
        threshold: 0,
      }
    );

    observer.observe(cardRef.current);

    return () => {
      observer.disconnect();
    };
  }, [isMobile]);

  // Determine if card should auto-scroll images:
  // On desktop: when hovered for 3s
  // On mobile: when card is in the center of the screen, stopping when scrolled away
  const isAutoScrolling = (!isMobile && isHovered) || (isMobile && isCenterInView);

  useEffect(() => {
    if (!isAutoScrolling || resolvedImages.length <= 1) {
      setCurrentImageIndex(0);
      return;
    }

    const timer = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % resolvedImages.length);
    }, 2800);

    return () => clearInterval(timer);
  }, [isAutoScrolling, resolvedImages.length]);

  const activeImage = resolvedImages[currentImageIndex] || resolvedImages[0] || { url: DEFAULT_FALLBACK_IMAGE, hint: 'property' };

  // Listen for map marker click highlight events
  useEffect(() => {
    const handleHighlight = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail && String(customEvent.detail.id) === String(cardPropertyId)) {
        setIsHighlighted(true);
        setTimeout(() => setIsHighlighted(false), 4000);
      }
    };

    if (typeof window !== 'undefined' && window.location.hash === `#property-${cardPropertyId}`) {
      setIsHighlighted(true);
      setTimeout(() => setIsHighlighted(false), 4000);
    }

    window.addEventListener('highlight_property_card', handleHighlight);
    return () => {
      window.removeEventListener('highlight_property_card', handleHighlight);
    };
  }, [cardPropertyId]);

  // Retrieve owner data for trust signaling
  const ownerRef = useMemoFirebase(() => (firestore && property.ownerId) ? doc(firestore, 'users', property.ownerId) : null, [firestore, property.ownerId]);
  const { data: owner } = useDoc<User>(ownerRef);

  // Coordinate extraction
  const extractCoords = (prop: Property): { lat: number; lng: number } => {
    const loc: any = prop.location;
    if (loc && typeof loc === 'object') {
      const lat = loc.latitude ?? loc._lat ?? loc.lat;
      const lng = loc.longitude ?? loc._long ?? loc.lng;
      if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0) {
        return { lat, lng };
      }
    }
    const geo: any = prop.geoPoint;
    if (geo && typeof geo === 'object') {
      const lat = geo.latitude ?? geo._lat ?? geo.lat;
      const lng = geo.longitude ?? geo._long ?? geo.lng;
      if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0) {
        return { lat, lng };
      }
    }
    if (typeof (prop as any).latitude === 'number' && typeof (prop as any).longitude === 'number' && (prop as any).latitude !== 0) {
      return { lat: (prop as any).latitude, lng: (prop as any).longitude };
    }
    const text = `${prop.addressString || ''} ${typeof prop.location === 'string' ? prop.location : ''} ${prop.title || ''}`.toLowerCase();
    if (text.includes('undi')) return { lat: 16.5866, lng: 81.4608 };
    if (text.includes('bhimavaram')) return { lat: 16.5449, lng: 81.5212 };
    if (text.includes('gopalapuram')) return { lat: 17.1084, lng: 81.5422 };
    if (text.includes('kakinada')) return { lat: 16.9891, lng: 82.2475 };
    if (text.includes('rajahmundry') || text.includes('rajamahendravaram')) return { lat: 17.0005, lng: 81.8040 };
    if (text.includes('eluru')) return { lat: 16.7107, lng: 81.0952 };
    if (text.includes('vijayawada')) return { lat: 16.5062, lng: 80.6480 };
    if (text.includes('tanuku')) return { lat: 16.7565, lng: 81.6811 };
    if (text.includes('palakollu')) return { lat: 16.5273, lng: 81.7335 };
    if (text.includes('tadepalligudem')) return { lat: 16.8145, lng: 81.5266 };
    if (text.includes('hyderabad')) return { lat: 17.3850, lng: 78.4867 };
    return { lat: 0, lng: 0 };
  };

  const coords = extractCoords(property);

  // Real-time user coordinates from GPS / Location detector
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('detected_coords');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
            setUserCoords(parsed);
          }
        } catch {}
      }
    }

    const handleLocationUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.coords && typeof detail.coords.lat === 'number' && typeof detail.coords.lng === 'number') {
        setUserCoords(detail.coords);
      }
    };

    window.addEventListener('location_detected', handleLocationUpdate);
    return () => window.removeEventListener('location_detected', handleLocationUpdate);
  }, []);

  // Calculate live distance (km) from user's current location to this property
  const distanceKm = useMemo(() => {
    if (!userCoords || coords.lat === 0 || coords.lng === 0) return null;
    const R = 6371;
    const dLat = ((coords.lat - userCoords.lat) * Math.PI) / 180;
    const dLon = ((coords.lng - userCoords.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((userCoords.lat * Math.PI) / 180) *
        Math.cos((coords.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const dist = R * c;
    return Math.round(dist * 10) / 10;
  }, [userCoords, coords]);

  const locationQuery = coords.lat !== 0 && coords.lng !== 0
    ? `${coords.lat},${coords.lng}`
    : encodeURIComponent(property.addressString || (typeof property.location === 'string' ? property.location : property.title));
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${locationQuery}`;

  const handleLocationClick = (e: React.MouseEvent) => {
    const mapContainer = document.getElementById('property-map');
    if (mapContainer) {
      e.preventDefault();
      mapContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.dispatchEvent(new CustomEvent('focus_map_property', {
        detail: {
          id: cardPropertyId,
          coords: coords.lat !== 0 ? coords : undefined,
          title: property.title,
        }
      }));
    }
  };

  const formatPrice = (price: number, isSale = false) => {
    return formatIndianCurrency(price, isSale);
  };

  // Active promotional deal or price drop definition
  const dealInfo = useMemo(() => {
    const dealsMap: Record<string, { badge: string; text: string; perk: string }> = {
      'prop-1': { badge: 'SAVE ₹3.5L', text: 'Price Down', perk: 'Free Modular Kitchen & Solar' },
      'prop-2': { badge: '₹3K/MO DOWN', text: '12% Drop', perk: 'Free 1st Month Maintenance' },
      'prop-3': { badge: 'SAVE ₹4.0L', text: 'Price Drop', perk: 'Free Legal Deed Verification' },
      'prop-4': { badge: 'RENT DOWN', text: 'Save ₹1.5k/mo', perk: 'Free High-Speed Wi-Fi + RO' },
      'prop-5': { badge: '0 DEPOSIT', text: 'Special Offer', perk: 'Zero Security Deposit Move-in' },
    };
    return dealsMap[cardPropertyId] || null;
  }, [cardPropertyId]);

  return (
    <>
      <Card
        ref={cardRef}
        id={`property-${cardPropertyId}`}
        data-property-id={cardPropertyId}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setCurrentImageIndex(0);
        }}
        className={cn(
          "flex h-full transform-gpu flex-col overflow-hidden shadow-lg transition-transform duration-300 md:hover:-translate-y-2 md:hover:shadow-2xl rounded-3xl sm:rounded-[2.5rem] border-muted/50 bg-card group scroll-mt-28 will-change-transform",
          isHighlighted && "ring-4 ring-primary ring-offset-4 ring-offset-background shadow-[0_0_40px_rgba(59,130,246,0.7)] scale-[1.03] border-primary animate-pulse"
        )}
      >
        {/* VISUAL HEADER: IMAGE & BADGES (Top AND Bottom of image are rounded) */}
        <CardHeader className="relative p-2.5 sm:p-3.5 pb-0 bg-transparent">
          <div className="relative h-48 sm:h-60 w-full overflow-hidden rounded-2xl sm:rounded-[2rem] bg-muted shadow-sm group/img">
            <Link href={`/properties/${cardPropertyId}`} className="block relative h-full w-full overflow-hidden cursor-pointer rounded-2xl sm:rounded-[2rem]" aria-label={`View ${property.title}`}>
              <Image
                key={activeImage.url}
                src={activeImage.url}
                alt={property.title || 'Property image'}
                data-ai-hint={activeImage.hint}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                unoptimized
                onError={(e) => {
                  (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                }}
                className="object-cover rounded-2xl sm:rounded-[2rem] transition-all duration-700 group-hover:scale-105"
              />

              {/* Multiple Images Indicator Dots on Hover */}
              {resolvedImages.length > 1 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 pointer-events-none">
                  {resolvedImages.map((_, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        idx === currentImageIndex
                          ? "w-3.5 bg-white"
                          : "w-1.5 bg-white/40"
                      )}
                    />
                  ))}
                </div>
              )}

              {/* Live property pulsing indicator */}
              {property.liveView && (
                <div className="absolute top-4 left-4 sm:top-5 sm:left-5 z-10 flex items-center gap-1.5 bg-emerald-500 text-white text-[9px] font-black tracking-widest uppercase px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-lg border border-emerald-400/20">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  Live View
                </div>
              )}

              {/* Deal / Price Down Badge */}
              {dealInfo && (
                <div
                  className={cn(
                    "absolute z-10 flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider backdrop-blur-md shadow-lg border",
                    property.liveView ? "top-12 left-4 sm:top-14 sm:left-5" : "top-4 left-4 sm:top-5 sm:left-5",
                    "bg-emerald-600/90 text-white border-emerald-400/30"
                  )}
                >
                  <span className="text-[11px]">📉</span>
                  <span>{dealInfo.badge}</span>
                </div>
              )}

              {/* Gradient Shade */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl sm:rounded-[2rem]" />
            </Link>

            {/* Top Right Header Controls: Registration Badge & Wishlist Heart Button */}
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 flex items-center gap-2 pointer-events-auto">
              <Badge variant="secondary" className="bg-black/60 backdrop-blur-md text-white border border-white/20 capitalize px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-black tracking-widest shadow-md pointer-events-none select-none">
                {property.registrationType || property.listingType}
              </Badge>
              <WishlistButton propertyId={cardPropertyId} propertyTitle={property.title} />
            </div>

            {/* Watch Video Tour Quick Pill (Shown if property has a video) */}
            {videoUrl && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsVideoModalOpen(true);
                }}
                className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 flex items-center gap-1.5 bg-black/80 hover:bg-black text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-xl transition-transform hover:scale-105 cursor-pointer"
                title="Watch Video Tour"
              >
                <Play size={12} className="fill-white text-white" /> Watch Video
              </button>
            )}
          </div>
        </CardHeader>

        {/* CORE INFO SECTION */}
        <CardContent className="flex-grow p-4 sm:p-7 pt-4">
          <div className="space-y-1">
            <h3 className="font-headline text-lg sm:text-xl font-bold truncate group-hover:text-primary transition-colors">
              <Link href={`/properties/${cardPropertyId}`}>
                {property.title}
              </Link>
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 h-[2.5em] leading-relaxed">
              {property.description}
            </p>
          </div>

          {/* QUICK MAP ACCESS & REAL-TIME DISTANCE */}
          <div className="mt-3 sm:mt-4 flex items-center justify-between gap-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleLocationClick}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary transition-colors uppercase tracking-tight cursor-pointer truncate max-w-[70%]"
              title="View on Map"
            >
              <MapPin size={14} className="text-accent shrink-0" />
              <span className="truncate">{property.addressString || (typeof property.location === 'string' ? property.location : 'View Map')}</span>
            </a>

            {distanceKm !== null && (
              <span 
                className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 shrink-0 uppercase tracking-wider"
                title={`Distance from your location: ${distanceKm} km`}
              >
                <Navigation size={10} className="fill-emerald-500/20 text-emerald-500" />
                {distanceKm < 1 ? '< 1 km' : `${distanceKm} km`}
              </span>
            )}
          </div>

          {/* PROPERTY SPECIFICATIONS */}
          <div className="mt-4 sm:mt-6 grid grid-cols-2 gap-2 sm:gap-3">
            <div className="flex items-center gap-2 bg-muted/40 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-border/50">
              <BedDouble size={16} className="text-primary shrink-0 sm:size-[18px]" />
              <span className="text-[11px] sm:text-xs font-bold uppercase truncate">{property.configuration || property.bhkType || 'Residential'}</span>
            </div>
            <div className="flex items-center gap-2 bg-muted/40 p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-border/50">
              <Car size={16} className="text-primary shrink-0 sm:size-[18px]" />
              <span className="text-[11px] sm:text-xs font-bold uppercase truncate">{property.amenities?.includes('parking') ? 'Parking' : 'None'}</span>
            </div>
          </div>
        </CardContent>

        {/* PRICING & CALL TO ACTION */}
        <CardFooter className="flex items-center justify-between p-4 sm:p-7 pt-0">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <div className="font-bold font-headline text-lg sm:text-2xl text-foreground tracking-tight">
                {property.listingType === 'rental'
                  ? `Rs. ${Number(property.monthlyRent || 0).toLocaleString('en-IN')}`
                  : formatPrice(Number(property.salePrice || 0), true)}
              </div>
              {dealInfo && (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  {dealInfo.text}
                </span>
              )}
            </div>
            {property.listingType === 'rental' && <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground uppercase -mt-0.5">Per Month</span>}
            {dealInfo && (
              <span className="text-[10px] font-extrabold text-primary truncate max-w-[170px] sm:max-w-[210px] mt-0.5" title={dealInfo.perk}>
                🎁 {dealInfo.perk}
              </span>
            )}
          </div>

          <Button asChild className="rounded-full h-10 sm:h-12 px-5 sm:px-7 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase text-[10px] sm:text-xs tracking-widest shadow-md transition-all hover:scale-105">
            <Link href={`/properties/${cardPropertyId}`}>
              View <ArrowUpRight className="ml-1 h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          </Button>
        </CardFooter>
      </Card>

      {/* WATCH VIDEO TOUR MODAL */}
      {videoUrl && (
        <Dialog open={isVideoModalOpen} onOpenChange={setIsVideoModalOpen}>
          <DialogContent className="sm:max-w-xl p-0 overflow-hidden rounded-2xl sm:rounded-3xl bg-black border-white/10 text-white">
            <DialogHeader className="p-4 bg-background/10 backdrop-blur-md">
              <DialogTitle className="text-sm font-bold flex items-center gap-2">
                <Film className="h-4 w-4 text-primary" />
                Video Tour: {property.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-white/70">
                Watch the walkthrough tour of this property.
              </DialogDescription>
            </DialogHeader>
            <div className="relative aspect-video w-full bg-black flex items-center justify-center">
              {videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be') ? (
                <iframe
                  src={videoUrl.replace('watch?v=', 'embed/')}
                  title="Property Video Tour"
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                >
                  Your browser does not support HTML video.
                </video>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
