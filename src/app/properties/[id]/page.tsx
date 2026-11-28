'use client';

/**
 * @fileOverview PROPERTY DETAIL PAGE
 * Updated to support Step 2 schema fields: propertyId, configuration, and registrationType.
 */

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { CommuteCalculator } from '@/components/commute-calculator';
import { MapPin, BedDouble, Bath, Car, Scaling, Building, MessageSquare, CheckCircle, Wifi, Rows, IndianRupee, Image as ImageIcon, ChevronRight, Loader, Phone, ArrowLeft, MessageCircle, Film, Gift, TrendingDown, Sparkles } from 'lucide-react';
import type { Amenity, Property, User } from '@/lib/types';
import { properties as mockProperties } from '@/lib/data';
import { useMemo, useState } from 'react';
import { formatIndianCurrency } from '@/lib/search-parser';
import { WishlistButton } from '@/components/property/wishlist-button';

const amenityIcons: Record<Amenity, React.ReactNode> = {
    pool: <CheckCircle size={20} />,
    gym: <CheckCircle size={20} />,
    parking: <Car size={20} />,
    wifi: <Wifi size={20} />,
    'pet-friendly': <CheckCircle size={20} />,
    balcony: <Rows size={20} />,
    garden: <CheckCircle size={20} />,
};

export default function PropertyDetailPage() {
  const params = useParams();
  const propertyId = params.id as string;
  const firestore = useFirestore();

  // STEP 2 COMPLIANCE: Searching standardized collections using the unique ID
  const rentalRef = useMemoFirebase(() => firestore ? doc(firestore, 'rental_properties', propertyId) : null, [firestore, propertyId]);
  const saleRef = useMemoFirebase(() => firestore ? doc(firestore, 'sale_properties', propertyId) : null, [firestore, propertyId]);
  const generalRef = useMemoFirebase(() => firestore ? doc(firestore, 'properties', propertyId) : null, [firestore, propertyId]);

  const { data: rentalData, isLoading: isRentalLoading, error: rentalError } = useDoc<Property>(rentalRef);
  const { data: saleData, isLoading: isSaleLoading, error: saleError } = useDoc<Property>(saleRef);
  const { data: generalData, isLoading: isGeneralLoading, error: generalError } = useDoc<Property>(generalRef);

  // Treat as loading if data hasn't arrived yet and ANY hook is still loading
  const hasData = Boolean(rentalData || saleData || generalData);
  const isAnyLoading = isRentalLoading || isSaleLoading || isGeneralLoading;
  const isLoading = !hasData && isAnyLoading && !rentalError && !saleError && !generalError;

  // Fallback to mock data if Firestore can't find the property
  const mockFallback = useMemo(() => {
    return mockProperties.find(
      (p) => p.id === propertyId || p.propertyId === propertyId
    ) || null;
  }, [propertyId]);

  const property = rentalData || saleData || generalData || (!isLoading ? mockFallback : null);

  const ownerRef = useMemoFirebase(() => (firestore && property?.ownerId) ? doc(firestore, 'users', property.ownerId) : null, [firestore, property?.ownerId]);
  const { data: owner } = useDoc<User>(ownerRef);

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] flex-col items-center justify-center text-center">
        <h2 className="text-2xl font-bold">Property not found</h2>
        <Button asChild className="mt-4">
          <Link href="/">Back to Home</Link>
        </Button>
      </div>
    );
  }

  const DEFAULT_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=1080';

  const rawImages = property.imageIds && property.imageIds.length > 0
    ? property.imageIds
    : [DEFAULT_FALLBACK_IMAGE];

  const propertyImages = rawImages.map((id, index) => {
    const placeholder = PlaceHolderImages.find(p => p.id === id);
    if (placeholder) return placeholder;
    return {
      id: `img-${index}`,
      description: 'Property Image',
      imageUrl: id || DEFAULT_FALLBACK_IMAGE,
      imageHint: 'property'
    };
  });

  const formatSalePrice = (price: number) => {
    return {
      compact: formatIndianCurrency(price, true),
      full: formatIndianCurrency(price, false)
    };
  };

  const dealInfo = useMemo(() => {
    const dealsMap: Record<string, {
      title: string;
      originalPrice: string;
      discountedPrice: string;
      savings: string;
      perk: string;
      perkValue: string;
    }> = {
      'prop-1': {
        title: 'Limited Time Builder Discount',
        originalPrice: '₹45.0 Lakhs',
        discountedPrice: '₹41.5 Lakhs',
        savings: 'Save ₹3.5 Lakhs',
        perk: 'Free Modular Kitchen & 2.5kVA Solar Inverter',
        perkValue: 'Worth ₹1.5 Lakhs Free',
      },
      'prop-2': {
        title: 'Special Rent Drop Deal',
        originalPrice: '₹25,000/mo',
        discountedPrice: '₹22,000/mo',
        savings: 'Save ₹3,000/mo',
        perk: 'Free 1st Month Maintenance + Zero Brokerage Fee',
        perkValue: 'Save ₹12,000',
      },
      'prop-3': {
        title: 'Verified Title Seller Rebate',
        originalPrice: '₹65.0 Lakhs',
        discountedPrice: '₹61.0 Lakhs',
        savings: 'Save ₹4.0 Lakhs',
        perk: 'Free Legal Title Verification & Stamp Paper Assistance',
        perkValue: 'Worth ₹35,000 Free',
      },
      'prop-4': {
        title: 'Instant Move-in Rent Reduction',
        originalPrice: '₹15,000/mo',
        discountedPrice: '₹13,500/mo',
        savings: 'Save ₹1,500/mo',
        perk: 'Free 100Mbps Fiber Wi-Fi + RO Water Purifier',
        perkValue: 'Worth ₹8,000 Free',
      },
      'prop-5': {
        title: 'Zero Deposit Promo Deal',
        originalPrice: '₹12,000/mo',
        discountedPrice: '₹10,800/mo',
        savings: 'Save ₹1,200/mo',
        perk: '0 Security Deposit Move-in + Professional Deep Cleaning',
        perkValue: 'Worth ₹15,000 Free',
      },
    };
    return dealsMap[property?.id || propertyId || ''] || null;
  }, [property?.id, propertyId]);

  const formatRentPrice = (price: number) => {
    return `Rs. ${Math.round(price || 0).toLocaleString('en-IN')}`;
  };

  return (
    <div className="container mx-auto max-w-6xl px-3 sm:px-4 py-6 sm:py-8">
      <div className="mb-4 sm:mb-6 flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.history.back()}
          className="rounded-full gap-2 text-xs font-black uppercase tracking-wider text-muted-foreground hover:text-foreground border-border/60 hover:bg-muted/60 shadow-sm"
        >
          <ArrowLeft size={16} /> Back
        </Button>
        <WishlistButton propertyId={propertyId} propertyTitle={property.title} size="md" />
      </div>

      <div className="mb-4">
        <h1 className="font-headline text-2xl sm:text-4xl font-bold tracking-tight">{property.title}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm sm:text-base text-muted-foreground">
          <MapPin size={18} className="shrink-0 text-accent" /> <span className="truncate">{property.addressString || (typeof property.location === 'string' ? property.location : '')}</span>
        </p>
      </div>

      {propertyImages.length > 0 && (
        <div className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg mb-6 sm:mb-8">
          {/* Top-Right Floating Love Symbol on Property Image */}
          <div className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-20">
            <WishlistButton propertyId={propertyId} propertyTitle={property.title} size="lg" />
          </div>
          <Carousel className="w-full">
            <CarouselContent>
              {propertyImages.map((img, index) => (
                <CarouselItem key={index}>
                  <div className="relative h-64 sm:h-80 md:h-96 bg-muted">
                    <Image
                      src={img.imageUrl || DEFAULT_FALLBACK_IMAGE}
                      alt={img.description || property.title}
                      data-ai-hint={img.imageHint}
                      fill
                      unoptimized
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                      }}
                      className="object-cover"
                    />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="left-3 sm:left-4" />
            <CarouselNext className="right-3 sm:right-4" />
          </Carousel>
        </div>
      )}

      {/* Video Tour Section */}
      {(property as any).videoUrl && (
        <div className="mb-6 sm:mb-8 rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg border border-border/60 bg-black">
          <div className="p-3 sm:p-4 bg-muted/40 border-b border-border/40 flex items-center justify-between">
            <span className="font-headline font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2">
              <Film className="h-4 w-4 text-primary" /> Video Walkthrough Tour
            </span>
          </div>
          <div className="relative aspect-video w-full bg-black flex items-center justify-center">
            {(property as any).videoUrl.includes('youtube.com') || (property as any).videoUrl.includes('youtu.be') ? (
              <iframe
                src={(property as any).videoUrl.replace('watch?v=', 'embed/')}
                title="Property Video Tour"
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video src={(property as any).videoUrl} controls className="w-full h-full object-contain" />
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="mb-6 sm:mb-8 rounded-2xl sm:rounded-3xl shadow-md border-border/60">
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
              <div className="flex justify-between items-center gap-2">
                 <CardTitle className="font-headline text-xl sm:text-2xl">Property Details</CardTitle>
                 <div className="flex items-center gap-2">
                   {property.liveView && (
                     <Badge className="bg-emerald-500 text-white hover:bg-emerald-600 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-wider animate-pulse">
                       <span className="h-1.5 w-1.5 rounded-full bg-white" />
                       Live View
                     </Badge>
                   )}
                   <Badge variant="secondary" className="capitalize text-[10px] sm:text-xs">{property.registrationType}</Badge>
                 </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 pt-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 text-center mb-6">
                <div className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-muted/40 border border-border/40"><Building className="text-primary size-5" /><span className="text-xs font-bold uppercase">{property.registrationType}</span></div>
                <div className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-muted/40 border border-border/40"><BedDouble className="text-primary size-5" /><span className="text-xs font-bold uppercase">{property.configuration || property.bhkType}</span></div>
                <div className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-muted/40 border border-border/40"><Car className="text-primary size-5" /><span className="text-xs font-bold uppercase">{property.amenities.includes('parking') ? 'Parking' : 'None'}</span></div>
                 <div className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-muted/40 border border-border/40"><IndianRupee className="text-primary size-5" />
                    <span className="text-xs font-bold uppercase">{property.listingType === 'sale' ? formatIndianCurrency(property.salePrice, true) : `${formatRentPrice(property.monthlyRent)}/mo`}</span>
                 </div>
              </div>
              <Separator />
              <div className="mt-6">
                <h3 className="font-headline font-semibold text-base sm:text-lg mb-2">Description</h3>
                <p className="text-sm sm:text-base text-muted-foreground whitespace-pre-wrap leading-relaxed">{property.description}</p>
              </div>
              <div className="mt-6">
                 <h3 className="font-headline font-semibold text-base sm:text-lg mb-4">Amenities</h3>
                 <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                   {property.amenities.map(amenity => (
                     <div key={amenity} className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
                       {amenityIcons[amenity]}
                       <span className="capitalize">{amenity.replace('-', ' ')}</span>
                     </div>
                   ))}
                 </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div className="space-y-6">
          <Card className="bg-accent text-accent-foreground rounded-2xl sm:rounded-3xl shadow-lg border-none">
            <CardHeader className="p-5 pb-2">
              <CardTitle className="font-headline text-sm uppercase tracking-wider font-bold">
                {property.listingType === 'sale' ? 'Asking Price (Rs.)' : 'Monthly Rent (Rs.)'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0">
                <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                    {property.listingType === 'sale' ? (
                      formatSalePrice(property.salePrice).compact
                    ) : (
                      <>
                        {formatRentPrice(property.monthlyRent)}
                        <span className="text-base font-semibold opacity-85 ml-1">/ month</span>
                      </>
                    )}
                </p>
                {property.listingType === 'sale' && (
                  <p className="text-xs font-semibold opacity-90 mt-1">
                    Standard: {formatSalePrice(property.salePrice).full}
                  </p>
                )}
                {property.listingType === 'rental' && (
                  <p className="text-xs font-semibold opacity-90 mt-1">
                    Security Deposit: {formatRentPrice(property.deposit)}
                  </p>
                )}
            </CardContent>
          </Card>

          {/* Active Price Drop & Included Add-on Offer Card */}
          {dealInfo && (
            <Card className="rounded-2xl sm:rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/10 shadow-lg overflow-hidden animate-in fade-in-50">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider shadow">
                    <TrendingDown className="h-3.5 w-3.5" />
                    {dealInfo.savings}
                  </span>
                  <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Live Deal
                  </span>
                </div>
                <div>
                  <h4 className="font-headline font-black text-sm text-foreground">
                    {dealInfo.title}
                  </h4>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                      {dealInfo.discountedPrice}
                    </span>
                    <span className="text-xs text-muted-foreground line-through font-semibold">
                      {dealInfo.originalPrice}
                    </span>
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-500/20 flex items-start gap-2">
                  <Gift className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs font-bold leading-snug">
                    <span className="text-foreground">{dealInfo.perk}</span>
                    <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold mt-0.5">
                      ({dealInfo.perkValue})
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="overflow-hidden rounded-2xl sm:rounded-3xl shadow-md border-border/60">
            <CardHeader className="bg-muted/50 p-5">
              <CardTitle className="font-headline text-base font-bold flex items-center justify-between">
                Owner & Contact Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <Avatar className="h-12 w-12 border-2 border-primary/20">
                  <AvatarFallback className="font-bold">{owner?.name ? owner.name.charAt(0) : 'O'}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-bold text-sm sm:text-base">{owner?.name || 'Property Host'}</p>
                  <p className="text-xs text-muted-foreground">Verified Listing Partner</p>
                </div>
              </div>

              {(property.contactNumber || owner?.phoneNumber) && (
                <div className="flex items-center gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/50 font-mono text-xs sm:text-sm font-bold">
                  <Phone className="h-4 w-4 text-primary shrink-0" />
                  <span>{property.contactNumber || owner?.phoneNumber}</span>
                </div>
              )}

              <Button asChild className="w-full font-bold h-11 rounded-xl shadow-md">
                <a href={`tel:${property.contactNumber || owner?.phoneNumber || ''}`}>
                  <Phone className="mr-2 h-4 w-4" /> Call / Contact Host
                </a>
              </Button>

              {(property.contactNumber || owner?.phoneNumber) && (
                <Button
                  asChild
                  className="w-full font-bold h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 gap-2"
                >
                  <a
                    href={`https://wa.me/${(property.contactNumber || owner?.phoneNumber || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hi, I am interested in your property "${property.title}" on Houses Hub.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          {property.location && typeof property.location === 'object' && 'latitude' in property.location && (
            <CommuteCalculator propertyGeoPoint={{ latitude: property.location.latitude, longitude: property.location.longitude }} />
          )}
        </div>
      </div>
    </div>
  );
}