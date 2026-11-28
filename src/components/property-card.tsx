'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Property, User } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { MapPin, BedDouble, Car, Scaling, Loader } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WishlistButton } from '@/components/property/wishlist-button';

type PropertyCardProps = {
  property: Property;
};

const DEFAULT_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=1080';

export function PropertyCard({ property }: PropertyCardProps) {
  const firestore = useFirestore();
  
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
        rootMargin: '-40% 0px -40% 0px',
        threshold: 0,
      }
    );

    observer.observe(cardRef.current);

    return () => {
      observer.disconnect();
    };
  }, [isMobile]);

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

  const ownerRef = useMemoFirebase(() => (firestore && property.ownerId) ? doc(firestore, 'users', property.ownerId) : null, [firestore, property.ownerId]);
  const { data: owner } = useDoc<User>(ownerRef);

  const extractCoords = (prop: Property): { lat: number; lng: number } => {
    const loc: any = prop.location;
    if (loc && typeof loc === 'object') {
      const lat = loc.latitude ?? loc._lat ?? loc.lat;
      const lng = loc.longitude ?? loc._long ?? loc.lng;
      if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0) return { lat, lng };
    }
    const geo: any = prop.geoPoint;
    if (geo && typeof geo === 'object') {
      const lat = geo.latitude ?? geo._lat ?? geo.lat;
      const lng = geo.longitude ?? geo._long ?? geo.lng;
      if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0) return { lat, lng };
    }
    return { lat: 0, lng: 0 };
  };

  const coords = extractCoords(property);
  const locationQuery = coords.lat !== 0 && coords.lng !== 0 
    ? `${coords.lat},${coords.lng}`
    : encodeURIComponent(typeof property.location === 'string' ? property.location : (property.addressString || property.title));
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${locationQuery}`;

  const formatPrice = (price: number) => {
    return `Rs. ${Math.round(price || 0).toLocaleString('en-IN')}`;
  };

  return (
    <Card 
      ref={cardRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setCurrentImageIndex(0);
      }}
      className="flex h-full transform-gpu flex-col overflow-hidden shadow-md transition-transform duration-300 md:hover:-translate-y-1 md:hover:shadow-xl rounded-[2.5rem] border-muted/50 will-change-transform"
    >
      <CardHeader className="relative p-3 pb-0 bg-transparent">
        <div className="relative h-56 w-full overflow-hidden rounded-3xl bg-muted shadow-xs">
          <Image
            key={activeImage.url}
            src={activeImage.url}
            alt={property.title || 'Property image'}
            data-ai-hint={activeImage.hint}
            fill
            unoptimized
            onError={(e) => {
              (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
            }}
            className="object-cover rounded-3xl transition-all duration-700"
          />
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
          <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
            <Badge variant={property.listingType === 'sale' ? 'default' : 'secondary'} className="bg-accent text-accent-foreground capitalize px-3 py-1 rounded-full text-xs font-bold pointer-events-none select-none">
              For {property.listingType}
            </Badge>
            <WishlistButton propertyId={property.propertyId || property.id} propertyTitle={property.title} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-grow p-6">
        <h3 className="font-headline text-xl font-bold truncate">
          <Link href={`/properties/${property.id}`} className="hover:underline">
            {property.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground mt-2 line-clamp-2 h-[2.5em]">{property.description}</p>
        
        <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary hover:underline">
          <MapPin size={16} className="text-primary" />
          {typeof property.location === 'string' ? property.location : (property.addressString || 'View Map')}
        </a>

        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          {property.listingType === 'rental' && (
            <>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <BedDouble size={18} className="text-primary" />
                <span className="font-medium">{(property as any).bhkType}</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Car size={18} className="text-primary" />
                <span className="font-medium">{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
          {property.listingType === 'sale' && (
             <>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Scaling size={18} className="text-primary" />
                <span className="font-medium">{(property as any).builtUpArea} sqft</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Car size={18} className="text-primary" />
                <span className="font-medium">{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between p-6 pt-0">
        <div className="font-bold font-headline text-2xl text-primary">
          {property.listingType === 'rental'
            ? `${formatPrice((property as any).monthlyRent)}/mo`
            : formatPrice((property as any).salePrice)}
        </div>
        <Button asChild className="rounded-full px-6 bg-accent hover:bg-accent/90 text-accent-foreground font-bold">
          <Link href={`/properties/${property.id}`}>View</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
