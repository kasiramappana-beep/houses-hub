'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCurrentUser } from '@/hooks/use-current-user';
import { compressImage, uploadPropertyImage } from '@/lib/supabase/storage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  UploadCloud,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  KeyRound,
  Home,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { BHKType, RegistrationType, Amenity } from '@/lib/types';

const BHK_OPTIONS: BHKType[] = ['1BHK', '2BHK', '3BHK', '4BHK+'];
const PROPERTY_TYPES: { label: string; value: RegistrationType }[] = [
  { label: 'Apartment / Flat', value: 'flat' },
  { label: 'Independent House', value: 'house' },
  { label: 'Luxury Villa', value: 'villa' },
  { label: 'Penthouse', value: 'penthouse' },
];

const AMENITY_LIST: { id: Amenity; label: string }[] = [
  { id: 'parking', label: 'Car Parking' },
  { id: 'wifi', label: 'High-speed Wifi' },
  { id: 'balcony', label: 'Balcony' },
  { id: 'garden', label: 'Garden' },
  { id: 'pet-friendly', label: 'Pet Friendly' },
  { id: 'gym', label: 'Fitness Gym' },
  { id: 'pool', label: 'Swimming Pool' },
];

export default function UploadPropertyPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: isUserLoading } = useCurrentUser();
  const { toast } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [listingType, setListingType] = useState<'rental' | 'sale'>('rental');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [deposit, setDeposit] = useState('');
  const [builtUpArea, setBuiltUpArea] = useState('');
  const [bhkType, setBhkType] = useState<BHKType>('2BHK');
  const [propertyType, setPropertyType] = useState<RegistrationType>('flat');
  const [addressString, setAddressString] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState<Amenity[]>(['parking', 'wifi']);

  // Image Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressedSize, setCompressedSize] = useState<number | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<string>('');

  // Prefill contact if user is loaded
  React.useEffect(() => {
    if (user) {
      if (user.phoneNumber && !contactNumber) setContactNumber(user.phoneNumber);
      if (user.email && !contactEmail) setContactEmail(user.email);
    }
  }, [user]);

  // Handle Image Selection with automatic compression preview
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Reject non-images
    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }

    try {
      setIsCompressing(true);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));

      // Test compression under 200 KB
      const compressed = await compressImage(file, { maxSizeBytes: 200 * 1024 });
      setCompressedSize(compressed.size);

      // Perform fast local authenticity check
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result as string;
        try {
          const valRes = await fetch('/api/validate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: dataUrl }),
          });
          const valData = await valRes.json();
          if (valData && !valData.isValid) {
            setImageError(valData.reason || 'Please upload a proper, genuine house photo.');
          }
        } catch (err) {
          // Local fallback allowed
        }
      };
      reader.readAsDataURL(compressed);
    } catch (err: any) {
      setImageError('Failed to process image. Please try another file.');
    } finally {
      setIsCompressing(false);
    }
  };

  const toggleAmenity = (id: Amenity) => {
    setSelectedAmenities((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImageError(null);

    if (!selectedFile) {
      setImageError('Please choose a genuine property photo before submitting.');
      return;
    }

    if (!title.trim()) {
      toast({ variant: 'destructive', title: 'Missing Title', description: 'Please enter a property title.' });
      return;
    }

    if (!price || Number(price) <= 0) {
      toast({ variant: 'destructive', title: 'Missing Price', description: 'Please enter a valid price/rent amount.' });
      return;
    }

    if (!addressString.trim()) {
      toast({ variant: 'destructive', title: 'Missing Location', description: 'Please specify the property address.' });
      return;
    }

    if (listingType === 'sale' && (!aadhaarNumber || aadhaarNumber.replace(/\s+/g, '').length < 12)) {
      toast({
        variant: 'destructive',
        title: 'Aadhaar Required for Sale',
        description: 'Per platform compliance, a valid 12-digit Aadhaar number is mandatory for sale properties.',
      });
      return;
    }

    try {
      setIsSubmitting(true);

      // Step 1: Compress & Upload to Supabase Storage
      setSubmitStep('Compressing photo under 200 KB & uploading to Supabase...');
      const uploadResult = await uploadPropertyImage(selectedFile, 'images', 'properties');

      if (uploadResult.error || !uploadResult.url) {
        throw new Error(uploadResult.error?.message || 'Failed to upload image to storage.');
      }

      const imageUrl = uploadResult.url;

      // Step 2: Save to Database
      setSubmitStep('Saving property listing to database...');
      const propertyId = `prop-${Date.now()}`;
      const payload: any = {
        id: propertyId,
        propertyId,
        ownerId: user?.userId || 'guest-user',
        title: title.trim(),
        description: description.trim() || undefined,
        location: addressString.trim(),
        addressString: addressString.trim(),
        registrationType: propertyType,
        propertyType: propertyType,
        bhkType: bhkType,
        configuration: bhkType,
        status: 'available',
        amenities: selectedAmenities,
        imageIds: [imageUrl],
        createdAt: new Date().toISOString(),
        contactNumber: contactNumber.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        aadhaarNumber: aadhaarNumber.trim() || undefined,
        listingType: listingType,
        liveView: true,
      };

      if (listingType === 'rental') {
        payload.monthlyRent = Number(price);
        payload.deposit = Number(deposit) || Number(price) * 2;
        payload.leaseDuration = 11;
      } else {
        payload.salePrice = Number(price);
        payload.builtUpArea = Number(builtUpArea) || 1200;
      }

      const res = await fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create listing.');
      }

      toast({
        title: 'Listing Published Successfully!',
        description: 'Your property has been listed live and is visible in your dashboard.',
      });

      router.push('/dashboard');
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Upload Error',
        description: err.message || 'Something went wrong while publishing your property.',
      });
    } finally {
      setIsSubmitting(false);
      setSubmitStep('');
    }
  };

  return (
    <div className="min-h-screen bg-background/50 pb-24 md:pb-16 pt-6">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">

        {/* ── Top Bar ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-3 mb-6">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="rounded-full h-10 w-10 p-0 hover:bg-muted text-muted-foreground"
          >
            <Link href="/dashboard" aria-label="Back to Dashboard">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">Upload New Property</h1>
            <p className="text-xs text-muted-foreground">List your home with high-speed under-200KB image optimization</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ── 1. Image Upload Card ──────────────────────────────── */}
          <Card className="rounded-3xl border-border/60 shadow-sm overflow-hidden bg-card">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-black flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    Property Photograph
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Select a genuine photo. It will automatically compress under 200 KB before upload.
                  </CardDescription>
                </div>
                {compressedSize && (
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20 font-bold">
                    Compressed: {(compressedSize / 1024).toFixed(1)} KB
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-5 pt-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />

              {!previewUrl ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-border/80 hover:border-primary/60 transition-colors rounded-2xl p-8 sm:p-12 text-center cursor-pointer flex flex-col items-center justify-center gap-3 bg-muted/20 group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <UploadCloud className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">Click to upload photo</p>
                    <p className="text-xs text-muted-foreground mt-0.5">JPEG, PNG, or WebP (Smartphone photos supported)</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
                      Auto-compressed &lt; 200 KB
                    </span>
                    <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
                      Genuine photo check
                    </span>
                  </div>
                </div>
              ) : (
                <div className="relative rounded-2xl overflow-hidden aspect-[16/10] bg-black/50 border border-border/50">
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 flex flex-col justify-between p-4">
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl min-h-[44px] px-4 text-xs font-bold bg-white/90 text-black hover:bg-white backdrop-blur-md"
                      >
                        Change Photo
                      </Button>
                    </div>

                    <div className="flex items-center justify-between text-white text-xs">
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span>Ready for Upload</span>
                      </div>
                      {compressedSize && (
                        <span className="text-[11px] bg-black/60 px-2.5 py-1 rounded-full backdrop-blur-md">
                          Final Size: {(compressedSize / 1024).toFixed(0)} KB (&lt;200KB)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Compression loading indicator */}
              {isCompressing && (
                <div className="flex items-center gap-2 text-xs text-primary font-bold mt-3">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Compressing image under 200 KB...</span>
                </div>
              )}

              {/* Image Error Alert */}
              {imageError && (
                <div className="flex items-start gap-2.5 p-3.5 mt-3 rounded-2xl bg-destructive/10 text-destructive border border-destructive/20 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Image Validation Notice</p>
                    <p className="mt-0.5 text-destructive/90">{imageError}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── 2. Listing Type & Key Info ─────────────────────────── */}
          <Card className="rounded-3xl border-border/60 shadow-sm p-5 space-y-5 bg-card">
            <div>
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                Listing Intent
              </Label>
              <div className="grid grid-cols-1 xs:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setListingType('rental')}
                  className={`min-h-[48px] p-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all border ${
                    listingType === 'rental'
                      ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20 scale-[1.02]'
                      : 'bg-muted/40 hover:bg-muted text-foreground border-border/50'
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                  Rent Out (Monthly)
                </button>

                <button
                  type="button"
                  onClick={() => setListingType('sale')}
                  className={`min-h-[48px] p-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all border ${
                    listingType === 'sale'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/20 scale-[1.02]'
                      : 'bg-muted/40 hover:bg-muted text-foreground border-border/50'
                  }`}
                >
                  <Home className="h-4 w-4" />
                  Sell Property
                </button>
              </div>
            </div>

            {/* Title */}
            <div>
              <Label htmlFor="title" className="text-xs font-bold">Property Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Spacious 2BHK Flat with Lake View in Gopalapuram"
                className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm"
                required
              />
            </div>

            {/* Price & Deposit/Area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="price" className="text-xs font-bold">
                  {listingType === 'rental' ? 'Monthly Rent (₹) *' : 'Sale Price (₹) *'}
                </Label>
                <Input
                  id="price"
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={listingType === 'rental' ? '18000' : '4500000'}
                  className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm font-semibold"
                  required
                />
              </div>

              <div>
                <Label htmlFor="secondaryPrice" className="text-xs font-bold">
                  {listingType === 'rental' ? 'Security Deposit (₹)' : 'Built-up Area (Sq. Ft)'}
                </Label>
                <Input
                  id="secondaryPrice"
                  type="number"
                  value={listingType === 'rental' ? deposit : builtUpArea}
                  onChange={(e) =>
                    listingType === 'rental' ? setDeposit(e.target.value) : setBuiltUpArea(e.target.value)
                  }
                  placeholder={listingType === 'rental' ? '36000' : '1450'}
                  className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm"
                />
              </div>
            </div>

            {/* BHK & Property Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-bold block mb-1.5">BHK Layout</Label>
                <div className="flex gap-2">
                  {BHK_OPTIONS.map((bhk) => (
                    <button
                      key={bhk}
                      type="button"
                      onClick={() => setBhkType(bhk)}
                      className={`flex-1 min-h-[44px] py-2 text-xs font-bold rounded-xl border transition-all ${
                        bhkType === bhk
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-muted/40 hover:bg-muted border-border/50 text-foreground'
                      }`}
                    >
                      {bhk}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold block mb-1.5">Property Type</Label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value as RegistrationType)}
                  className="w-full min-h-[44px] h-11 rounded-xl bg-background border border-border px-3 text-base sm:text-sm font-medium focus:ring-2 focus:ring-primary outline-none"
                >
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt.value} value={pt.value}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Address */}
            <div>
              <Label htmlFor="address" className="text-xs font-bold">Address / Locality *</Label>
              <Input
                id="address"
                value={addressString}
                onChange={(e) => setAddressString(e.target.value)}
                placeholder="e.g. Near RTC Complex, Danavaipeta, Rajahmundry"
                className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm"
                required
              />
            </div>
          </Card>

          {/* ── 3. Contact & Compliance Verification ───────────────── */}
          <Card className="rounded-3xl border-border/60 shadow-sm p-5 space-y-4 bg-card">
            <CardTitle className="text-base font-black flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-primary" />
              Owner & Contact Verification
            </CardTitle>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="contactNumber" className="text-xs font-bold">Contact Phone Number *</Label>
                <Input
                  id="contactNumber"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm"
                  required
                />
              </div>

              <div>
                <Label htmlFor="contactEmail" className="text-xs font-bold">Contact Email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="owner@example.com"
                  className="rounded-xl min-h-[44px] h-11 mt-1 text-base sm:text-sm"
                />
              </div>
            </div>

            {/* Aadhaar number requirement for Selling */}
            {listingType === 'sale' && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <Label htmlFor="aadhaar" className="text-xs font-bold text-amber-600 dark:text-amber-400 block mb-1">
                  12-Digit Aadhaar Number (Mandatory for Property Sale) *
                </Label>
                <Input
                  id="aadhaar"
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value)}
                  placeholder="1234 5678 9012"
                  maxLength={14}
                  className="rounded-xl h-11 text-sm bg-background"
                  required
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Required to prevent duplicate and fake sale listings. Kept private and encrypted.
                </p>
              </div>
            )}
          </Card>

          {/* ── 4. Amenities & Description ─────────────────────────── */}
          <Card className="rounded-3xl border-border/60 shadow-sm p-5 space-y-4 bg-card">
            <div>
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-2.5">
                Included Amenities
              </Label>
              <div className="flex flex-wrap gap-2">
                {AMENITY_LIST.map((amenity) => {
                  const isChecked = selectedAmenities.includes(amenity.id);
                  return (
                    <button
                      key={amenity.id}
                      type="button"
                      onClick={() => toggleAmenity(amenity.id)}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-full border transition-all ${
                        isChecked
                          ? 'bg-primary/15 text-primary border-primary/30 ring-1 ring-primary/40'
                          : 'bg-muted/30 text-muted-foreground border-border/50 hover:bg-muted'
                      }`}
                    >
                      {amenity.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="description" className="text-xs font-bold">Property Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mention nearby landmarks, water availability, power backup, or terms..."
                className="rounded-2xl min-h-[90px] mt-1 text-sm resize-none"
              />
            </div>
          </Card>

          {/* ── Submit CTA ─────────────────────────────────────────── */}
          <div className="space-y-3 pt-2">
            <Button
              type="submit"
              disabled={isSubmitting || isCompressing}
              className="w-full h-13 rounded-2xl font-black text-base bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl shadow-primary/25 transition-all"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>{submitStep || 'Publishing Property...'}</span>
                </div>
              ) : (
                'Publish Property Listing'
              )}
            </Button>

            <p className="text-center text-[11px] text-muted-foreground">
              By publishing, you agree to our <Link href="/terms" className="underline hover:text-foreground">Terms of Use</Link> and <Link href="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>.
            </p>
          </div>

        </form>
      </div>
    </div>
  );
}
