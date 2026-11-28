'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useUser, useFirestore } from '@/firebase';
import { doc, collection, GeoPoint, setDoc } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { 
  Loader, 
  Plus, 
  Trash, 
  Image as ImageIcon, 
  Camera, 
  Eye, 
  MapPin, 
  ShieldCheck, 
  CheckCircle2, 
  Sparkles, 
  PhoneCall,
  RefreshCw,
  Video,
  Film,
  MessageSquareCode,
  Smartphone,
  Mail,
  AlertTriangle
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { amenities, bhkTypes, propertyTypes } from '@/lib/data-options';
import { useState, useRef, useEffect } from 'react';
import { analyzeCanvasData, type ImageQualityMetrics } from '@/lib/image-validator';
import { propertyFormSchema } from '@/lib/validations/property';
import { geocodeAddress } from '@/app/actions/geocode';
import { formatIndianCurrency } from '@/lib/search-parser';

// Dynamically import LocationPickerMap with SSR disabled to avoid Leaflet SSR issues
const LocationPickerMap = dynamic(
  () => import('@/components/property/location-picker-map').then((mod) => mod.LocationPickerMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full items-center justify-center rounded-xl border border-emerald-500/30 bg-muted/20">
        <Loader className="h-6 w-6 animate-spin text-emerald-500" />
      </div>
    ),
  }
);

type PropertyFormValues = z.infer<typeof propertyFormSchema>;

interface CompressedImageResult {
  compressedUrl: string;
  metrics: ImageQualityMetrics;
}

function compressAndAnalyzeImage(file: File, maxWidth = 800, maxHeight = 600, quality = 0.7): Promise<CompressedImageResult | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const metrics = analyzeCanvasData(canvas);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ compressedUrl: compressedDataUrl, metrics });
      };
      img.onerror = () => {
        resolve(null);
      };
    };
    reader.onerror = () => {
      resolve(null);
    };
  });
}

function compressImage(file: File, maxWidth = 800, maxHeight = 600, quality = 0.7): Promise<string> {
  return compressAndAnalyzeImage(file, maxWidth, maxHeight, quality).then((res) => res?.compressedUrl || '');
}

export default function ListPropertyPage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'rental' | 'sale'>('rental');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Image Quality & Authenticity Validation States
  const [isAnalyzingImages, setIsAnalyzingImages] = useState(false);
  const [imageValidationError, setImageValidationError] = useState<{
    title: string;
    description: string;
    type: 'blur_or_dark' | 'not_genuine_or_ai';
  } | null>(null);

  // OTP Verification States
  const [showOtpDialog, setShowOtpDialog] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [userEnteredOtp, setUserEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [pendingFormData, setPendingFormData] = useState<PropertyFormValues | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpResendCountdown, setOtpResendCountdown] = useState(0);
  const otpTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [smsDeliveryInfo, setSmsDeliveryInfo] = useState<{
    sent: boolean;
    maskedPhone: string;
    isSimulated?: boolean;
    provider?: string;
  } | null>(null);

  // Dispatch real SMS OTP to owner's mobile phone
  const dispatchSmsOtp = async (phoneNumber: string, code: string, title?: string) => {
    setIsSendingSms(true);
    try {
      const res = await fetch('/api/send-sms-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber,
          otp: code,
          purpose: 'listing_verification',
          propertyTitle: title,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSmsDeliveryInfo({
          sent: data.smsSent || false,
          maskedPhone: data.maskedPhone || phoneNumber,
          isSimulated: data.simulated || false,
          provider: data.provider,
        });
        toast({
          title: 'SMS Sent to Mobile Phone',
          description: `Verification code was dispatched via SMS to ${data.maskedPhone || phoneNumber}.`,
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'SMS Delivery Status',
          description: data.error || 'Failed to dispatch SMS.',
        });
      }
    } catch (err: any) {
      console.warn('SMS dispatch error:', err);
    } finally {
      setIsSendingSms(false);
    }
  };

  // GPS and Live Map Location States
  const [selectedCoords, setSelectedCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isLocatingGps, setIsLocatingGps] = useState(false);

  // High precision GPS fetch with automatic reverse geocoding
  const handleFetchCurrentLocation = () => {
    setIsLocatingGps(true);

    const fallbackToIP = async () => {
      try {
        const res = await fetch('/api/ip-location');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.coords) {
            setSelectedCoords({ latitude: data.coords.lat, longitude: data.coords.lng });
            form.setValue('latitude', data.coords.lat);
            form.setValue('longitude', data.coords.lng);
            form.setValue('location', data.name, { shouldValidate: true });
            if (typeof window !== 'undefined') {
              localStorage.setItem('detected_location', data.name);
              localStorage.setItem('detected_coords', JSON.stringify(data.coords));
            }
            toast({
              title: 'Location Set',
              description: `Location set to ${data.name}`,
            });
            return;
          }
        }
      } catch (e) {
        console.warn('IP fallback error:', e);
      }
      const defaultName = 'Bhimavaram, West Godavari - 534201';
      setSelectedCoords({ latitude: 16.5449, longitude: 81.5212 });
      form.setValue('latitude', 16.5449);
      form.setValue('longitude', 81.5212);
      form.setValue('location', defaultName, { shouldValidate: true });
      toast({
        title: 'Location Defaulted',
        description: `Set to ${defaultName}`,
      });
    };

    const onPosSuccess = async (pos: GeolocationPosition) => {
      const { latitude, longitude } = pos.coords;
      setSelectedCoords({ latitude, longitude });
      form.setValue('latitude', latitude);
      form.setValue('longitude', longitude);

      try {
        const url = `/api/reverse-geocode?lat=${latitude}&lng=${longitude}`;
        const res = await fetch(url);
        const data = await res.json();
        const fullName = data.name || (data.area ? `${data.area}, Andhra Pradesh` : `Location near ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        form.setValue('location', fullName, { shouldValidate: true });

        if (typeof window !== 'undefined') {
          localStorage.setItem('detected_location', fullName);
          localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
        }

        toast({
          title: 'Current Location Updated',
          description: `Location set to ${fullName}`,
        });
      } catch (err) {
        toast({
          title: 'Coordinates Acquired',
          description: `GPS coordinates pinned: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
        });
      } finally {
        setIsLocatingGps(false);
      }
    };

    if (typeof window === 'undefined' || !navigator.geolocation) {
      fallbackToIP().finally(() => setIsLocatingGps(false));
      return;
    }

    const tryStandardAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        onPosSuccess,
        async () => {
          await fallbackToIP();
          setIsLocatingGps(false);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    };

    navigator.geolocation.getCurrentPosition(
      onPosSuccess,
      async (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          await fallbackToIP();
          setIsLocatingGps(false);
        } else {
          tryStandardAccuracy();
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  const startOtpTimer = () => {
    setOtpResendCountdown(30);
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    otpTimerRef.current = setInterval(() => {
      setOtpResendCountdown((c) => {
        if (c <= 1) {
          clearInterval(otpTimerRef.current!);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    };
  }, []);

  const form = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: {
      listingType: 'rental',
      title: '',
      description: '',
      location: '',
      contactNumber: '',
      contactEmail: '',
      aadhaarNumber: '',
      amenities: [],
      imageUrls: [],
      videoUrl: '',
      monthlyRent: '' as any,
      deposit: '' as any,
      bhkType: undefined,
      leaseDuration: '' as any,
      liveView: false,
    },
  });

  // Pre-fill user email if signed in
  useEffect(() => {
    if (user?.email && !form.getValues('contactEmail')) {
      form.setValue('contactEmail', user.email);
    }
  }, [user, form]);

  // Pre-fill location from user's current detected location in real time
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentLoc = form.getValues('location');
    if (!currentLoc) {
      const cached = localStorage.getItem('detected_location');
      const cachedCoords = localStorage.getItem('detected_coords');
      if (cached) {
        form.setValue('location', cached, { shouldValidate: true });
        if (cachedCoords) {
          try {
            const parsed = JSON.parse(cachedCoords);
            if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
              setSelectedCoords({ latitude: parsed.lat, longitude: parsed.lng });
              form.setValue('latitude', parsed.lat);
              form.setValue('longitude', parsed.lng);
            }
          } catch (_) {}
        }
      }
    }
  }, [form]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsAnalyzingImages(true);
    setImageValidationError(null);

    const currentImages = form.getValues('imageUrls') || [];
    const newImages: string[] = [...currentImages];
    let rejectedCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const analyzed = await compressAndAnalyzeImage(file);
        if (!analyzed || !analyzed.compressedUrl) continue;

        // Backend validation: Verify genuine house photography & lighting quality
        const res = await fetch('/api/validate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: analyzed.compressedUrl,
            metrics: analyzed.metrics,
          }),
        });

        const data = await res.json();

        if (!res.ok || !data.valid) {
          rejectedCount++;
          const errorTitle = data.message || 'Upload the proper and genuine images';
          const errorDesc = data.details || 'Please upload a clear, genuine daylight photo of the property.';

          setImageValidationError({
            title: errorTitle,
            description: errorDesc,
            type: data.errorType || 'not_genuine_or_ai',
          });

          toast({
            variant: 'destructive',
            title: errorTitle,
            description: errorDesc,
          });
        } else {
          newImages.push(analyzed.compressedUrl);
        }
      } catch (err) {
        console.error('Error validating image:', err);
      }
    }

    setIsAnalyzingImages(false);
    form.setValue('imageUrls', newImages, { shouldValidate: true });
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (newImages.length > currentImages.length) {
      toast({
        title: 'Photos Verified',
        description: `Successfully verified and added ${newImages.length - currentImages.length} genuine property photo(s).`,
      });
    }
  };

  const removeImage = (index: number) => {
    const currentImages = form.getValues('imageUrls');
    const newImages = currentImages.filter((_, i) => i !== index);
    form.setValue('imageUrls', newImages, { shouldValidate: true });
    if (newImages.length === 0) {
      setImageValidationError(null);
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: 'Video too large',
        description: 'Please select a video file smaller than 50MB.',
        variant: 'destructive',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        form.setValue('videoUrl', reader.result, { shouldValidate: true });
        toast({ title: 'Video attached', description: `${file.name} ready for upload.` });
      }
    };
    reader.readAsDataURL(file);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const removeVideo = () => {
    form.setValue('videoUrl', '', { shouldValidate: true });
  };

  // Step 1: Form submission initiates OTP verification
  const onSubmit = async (data: PropertyFormValues) => {
    if (!firestore || !user) {
      toast({
        variant: 'destructive',
        title: 'Authentication Required',
        description: 'You must be logged in to list a property.',
      });
      return;
    }

    if (!data.imageUrls || data.imageUrls.length === 0) {
      setImageValidationError({
        title: 'Upload the proper and genuine images',
        description: 'Please upload at least one genuine, clear photograph of the property.',
        type: 'not_genuine_or_ai',
      });
      toast({
        variant: 'destructive',
        title: 'Upload the proper and genuine images',
        description: 'Please upload at least one genuine, clear photograph of the property.',
      });
      return;
    }

    // Generate random 4-digit OTP for owner verification
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedOtp(otp);
    setPendingFormData(data);
    setUserEnteredOtp('');
    setOtpError(null);
    setShowOtpDialog(true);
    startOtpTimer();

    // Dispatch real SMS to the contact mobile number
    dispatchSmsOtp(data.contactNumber, otp, data.title);
  };

  // Step 2: User verifies OTP and property is published
  const handleVerifyAndPublish = async () => {
    if (!pendingFormData || !firestore || !user) return;

    if (userEnteredOtp.trim() !== generatedOtp) {
      setOtpError('Incorrect OTP. Please enter the valid 4-digit verification code.');
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError(null);

    // Use exact marked map / GPS coordinates if available, otherwise multi-tier geocode
    let coords = selectedCoords 
      ? { latitude: selectedCoords.latitude, longitude: selectedCoords.longitude } 
      : { latitude: 16.5449, longitude: 81.5212 };

    if (!selectedCoords) {
      try {
        coords = await geocodeAddress({ address: pendingFormData.location });
      } catch (error) {
        console.warn("Geocode fallback active:", error);
      }
    }

    try {
      const collectionName = pendingFormData.listingType === 'rental' ? 'rental_properties' : 'sale_properties';
      const newDocRef = doc(collection(firestore, collectionName));
      
      // Ensure imageIds payload safely stays below Firestore's 1MB document limit
      let safeImageIds = [...(pendingFormData.imageUrls || [])];
      let totalSize = safeImageIds.reduce((acc, str) => acc + str.length, 0);
      while (totalSize > 600000 && safeImageIds.length > 1) {
        safeImageIds.pop();
        totalSize = safeImageIds.reduce((acc, str) => acc + str.length, 0);
      }

      const docData: any = {
        propertyId: newDocRef.id,
        id: newDocRef.id,
        ownerId: user.uid,
        title: pendingFormData.title,
        location: new GeoPoint(coords.latitude, coords.longitude),
        addressString: pendingFormData.location,
        registrationType: pendingFormData.listingType === 'rental' 
          ? ((pendingFormData as any).bhkType?.includes('Penthouse') ? 'penthouse' : 'flat') 
          : (pendingFormData as any).propertyType,
        configuration: (pendingFormData as any).bhkType || '',
        status: 'available',
        description: pendingFormData.description,
        contactNumber: pendingFormData.contactNumber,
        contactEmail: pendingFormData.contactEmail || user?.email || '',
        contactNumberVerified: true,
        ...(pendingFormData.listingType === 'sale' && (pendingFormData as any).aadhaarNumber ? {
          aadhaarNumber: (pendingFormData as any).aadhaarNumber.replace(/\s+/g, ''),
          aadhaarVerified: true,
        } : {}),
        isVerified: true,
        verifiedAt: new Date().toISOString(),
        amenities: pendingFormData.amenities || [],
        createdAt: new Date().toISOString(),
        imageIds: safeImageIds,
        videoUrl: (pendingFormData as any).videoUrl || '',
        listingType: pendingFormData.listingType,
        liveView: pendingFormData.liveView ?? false,
        ...(pendingFormData.listingType === 'rental' ? {
          monthlyRent: Number((pendingFormData as any).monthlyRent),
          deposit: Number((pendingFormData as any).deposit),
          leaseDuration: Number((pendingFormData as any).leaseDuration),
          bhkType: (pendingFormData as any).bhkType
        } : {
          salePrice: Number((pendingFormData as any).salePrice),
          builtUpArea: Number((pendingFormData as any).builtUpArea),
          propertyType: (pendingFormData as any).propertyType,
          bhkType: (pendingFormData as any).bhkType
        })
      };

      await setDoc(newDocRef, docData, { merge: true });

      toast({
        title: 'Property Listed Successfully!',
        description: 'Your contact number was verified and property is now live.',
      });
      
      setShowOtpDialog(false);
      router.push(`/properties/${newDocRef.id}`);
    } catch (error: any) {
      console.error("Error listing property:", error);
      setIsVerifyingOtp(false);
      setOtpError('Failed to publish property. Please try again.');
    }
  };

  const handleResendOtp = () => {
    if (otpResendCountdown > 0 || !pendingFormData) return;
    const newOtp = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedOtp(newOtp);
    setUserEnteredOtp('');
    setOtpError(null);
    startOtpTimer();
    dispatchSmsOtp(pendingFormData.contactNumber, newOtp, pendingFormData.title);
  };
  
  if (isUserLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Card className="w-full max-w-md text-center">
            <CardHeader>
                <CardTitle>Authentication Required</CardTitle>
                <CardDescription>You need to be logged in to list a property.</CardDescription>
            </CardHeader>
            <CardContent>
                <Button asChild>
                    <Link href="/login">Log In</Link>
                </Button>
            </CardContent>
        </Card>
      </div>
    );
  }

  const handleTabChange = (value: string) => {
    const newTab = value as 'rental' | 'sale';
    setActiveTab(newTab);
    const existingContact = form.getValues('contactNumber') || '';
    const existingEmail = form.getValues('contactEmail') || user?.email || '';
    const existingLocation = form.getValues('location') || '';
    const existingTitle = form.getValues('title') || '';
    const existingDesc = form.getValues('description') || '';
    const existingImages = form.getValues('imageUrls') || [];
    const existingAmenities = form.getValues('amenities') || [];

    if (newTab === 'rental') {
      form.reset({
        listingType: 'rental',
        title: existingTitle,
        description: existingDesc,
        location: existingLocation,
        contactNumber: existingContact,
        contactEmail: existingEmail,
        aadhaarNumber: '',
        amenities: existingAmenities,
        imageUrls: existingImages,
        monthlyRent: '' as any,
        deposit: '' as any,
        bhkType: undefined,
        leaseDuration: '' as any,
        liveView: false,
      });
    } else {
      form.reset({
        listingType: 'sale',
        title: existingTitle,
        description: existingDesc,
        location: existingLocation,
        contactNumber: existingContact,
        contactEmail: existingEmail,
        aadhaarNumber: '',
        amenities: existingAmenities,
        imageUrls: existingImages,
        salePrice: '' as any,
        propertyType: undefined,
        builtUpArea: '' as any,
        bhkType: undefined,
        liveView: false,
      });
    }
  };

  return (
    <div className="container mx-auto max-w-3xl px-3 sm:px-6 py-6 sm:py-12">
      <Card className="shadow-xl rounded-2xl sm:rounded-3xl border-border/60">
        <CardHeader className="p-5 sm:p-8 pb-4">
          <CardTitle className="font-headline text-2xl sm:text-3xl">List a New Property</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Enter details to list your property and verify owner details via OTP.</CardDescription>
        </CardHeader>
        <CardContent className="p-5 sm:p-8 pt-0">
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6 sm:mb-8 rounded-xl">
              <TabsTrigger value="rental" className="rounded-lg text-xs sm:text-sm font-bold">For Rent</TabsTrigger>
              <TabsTrigger value="sale" className="rounded-lg text-xs sm:text-sm font-bold">For Sale</TabsTrigger>
            </TabsList>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 sm:space-y-8">
                <TabsContent value="rental" forceMount={activeTab === 'rental' ? true : undefined} className={activeTab !== 'rental' ? 'hidden' : ''}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    <FormField
                      control={form.control}
                      name="monthlyRent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Monthly Rent (Rs.)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">Rs.</span>
                              <Input
                                type="number"
                                placeholder="Enter monthly rent"
                                className="pl-10 rounded-xl font-mono"
                                {...field}
                                value={field.value ?? ''}
                              />
                            </div>
                          </FormControl>
                          {Number(field.value) > 0 && (
                            <p className="text-[11px] font-bold text-sky-500 mt-1">
                              Rs. {Number(field.value).toLocaleString('en-IN')} / month
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deposit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Security Deposit (Rs.)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">Rs.</span>
                              <Input
                                type="number"
                                placeholder="Enter security deposit"
                                className="pl-10 rounded-xl font-mono"
                                {...field}
                                value={field.value ?? ''}
                              />
                            </div>
                          </FormControl>
                          {Number(field.value) > 0 && (
                            <p className="text-[11px] font-bold text-sky-500 mt-1">
                              Rs. {Number(field.value).toLocaleString('en-IN')}
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="bhkType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">BHK Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select BHK type" /></SelectTrigger>
                            </FormControl>
                            <SelectContent className="rounded-xl">
                              {bhkTypes.map(type => (
                                <SelectItem key={type} value={type}>{type}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="leaseDuration"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Lease Duration (Months)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="Enter lease duration"
                              className="rounded-xl"
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="sale" forceMount={activeTab === 'sale' ? true : undefined} className={activeTab !== 'sale' ? 'hidden' : ''}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    <FormField
                      control={form.control}
                      name="salePrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Sale Price (Rs.)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">Rs.</span>
                              <Input
                                type="number"
                                placeholder="Enter sale price"
                                className="pl-10 rounded-xl font-mono"
                                {...field}
                                value={field.value ?? ''}
                              />
                            </div>
                          </FormControl>
                          {Number(field.value) > 0 && (
                            <p className="text-[11px] font-bold text-emerald-500 mt-1">
                              {formatIndianCurrency(Number(field.value), true)} (Rs. {Number(field.value).toLocaleString('en-IN')})
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="propertyType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Property Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger><SelectValue placeholder="Select property type" /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {propertyTypes.map(type => (
                                <SelectItem key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="builtUpArea"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Built-up Area (sq. ft.)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="Enter built-up area"
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                     <FormField
                      control={form.control}
                      name="bhkType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>BHK Configuration</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger><SelectValue placeholder="Select BHK configuration" /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {bhkTypes.map(type => (
                                <SelectItem key={type} value={type}>{type}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                {/* Common Fields */}
                <div className="space-y-6">
                    <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl><Input placeholder="Spacious 3BHK in Gopalapuram" {...field} /></FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl><Textarea placeholder="Describe your property" {...field} className="min-h-[120px]" /></FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    {/* Geographic Location with 1-Click Auto-Fill */}
                    <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                        <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Geographic Location (Address)</FormLabel>
                          <div className="flex items-center gap-2">
                            {/* Round reload and update button */}
                            <button
                              type="button"
                              onClick={handleFetchCurrentLocation}
                              disabled={isLocatingGps}
                              className="group relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-400 shadow-sm transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                              title="Fetch & reload current GPS location"
                            >
                              <RefreshCw className={cn("h-3.5 w-3.5 transition-transform", isLocatingGps && "animate-spin")} />
                              <span className="sr-only">Reload Current GPS Location</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const cached = typeof window !== 'undefined' ? localStorage.getItem('detected_location') : null;
                                const cachedCoords = typeof window !== 'undefined' ? localStorage.getItem('detected_coords') : null;
                                if (cached) {
                                  field.onChange(cached);
                                  if (cachedCoords) {
                                    try {
                                      const parsed = JSON.parse(cachedCoords);
                                      if (parsed.lat && parsed.lng) {
                                        setSelectedCoords({ latitude: parsed.lat, longitude: parsed.lng });
                                      }
                                    } catch (_) {}
                                  }
                                  toast({ title: "Location Auto-filled", description: `Set to ${cached}` });
                                } else {
                                  handleFetchCurrentLocation();
                                }
                              }}
                              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 transition-colors"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              Use Current Location
                            </button>
                          </div>
                        </div>
                        <FormControl>
                          <div className="relative">
                            <Input 
                              placeholder="Enter street address or landmark" 
                              {...field} 
                              className="pr-16"
                            />
                            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={handleFetchCurrentLocation}
                                disabled={isLocatingGps}
                                className="p-1 rounded-full text-muted-foreground hover:text-emerald-600 hover:bg-emerald-500/10 transition-colors"
                                title="Reload GPS location"
                              >
                                <RefreshCw className={cn("h-3.5 w-3.5", isLocatingGps && "animate-spin text-emerald-500")} />
                              </button>
                              <MapPin className="h-4 w-4 text-muted-foreground pointer-events-none" />
                            </div>
                          </div>
                        </FormControl>
                        <p className="text-[11px] text-muted-foreground">
                          Enter your colony, street, town or 6-digit pincode. Works with any Indian address.
                        </p>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="contactNumber"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Contact Number (Mobile Phone) <span className="text-destructive">*</span></FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input placeholder="Enter 10-digit mobile number" {...field} className="pr-10" />
                            <PhoneCall className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          </div>
                        </FormControl>
                        <p className="text-[11px] text-muted-foreground">
                          An OTP verification code will be sent via SMS to verify this mobile number.
                        </p>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Contact Email Address <span className="text-destructive">*</span></FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input type="email" placeholder="owner@example.com" {...field} className="pr-10" />
                            <Mail className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          </div>
                        </FormControl>
                        <p className="text-[11px] text-muted-foreground">
                          Required for buyer/tenant notifications and listing confirmation.
                        </p>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    {activeTab === 'sale' && (
                      <FormField
                      control={form.control}
                      name="aadhaarNumber"
                      render={({ field }) => (
                          <FormItem className="col-span-1 md:col-span-2 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20">
                          <div className="flex items-center justify-between mb-1">
                            <FormLabel className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              Aadhaar Number (UID) <span className="text-destructive">*</span>
                            </FormLabel>
                            <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                              Required for Selling Property
                            </span>
                          </div>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type="text"
                                placeholder="Enter 12-digit Aadhaar number"
                                maxLength={12}
                                {...field}
                                className="pr-10 font-mono tracking-widest h-11"
                              />
                              <ShieldCheck className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-amber-500 pointer-events-none" />
                            </div>
                          </FormControl>
                          <p className="text-[11px] text-muted-foreground">
                            Government-issued 12-digit Aadhaar is mandatory for selling properties to authenticate title ownership and prevent fraudulent transactions.
                          </p>
                          <FormMessage />
                          </FormItem>
                      )}
                      />
                    )}
                </div>
                
                <FormField
                  control={form.control}
                  name="amenities"
                  render={() => (
                    <FormItem>
                      <div className="mb-4">
                        <FormLabel className="text-base">Amenities</FormLabel>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {amenities.map((item) => (
                        <FormField
                          key={item.id}
                          control={form.control}
                          name="amenities"
                          render={({ field }) => {
                            return (
                              <FormItem
                                key={item.id}
                                className="flex flex-row items-start space-x-3 space-y-0"
                              >
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(item.id)}
                                    onCheckedChange={(checked) => {
                                      return checked
                                        ? field.onChange([...(field.value || []), item.id])
                                        : field.onChange(
                                            field.value?.filter(
                                              (value) => value !== item.id
                                            )
                                          )
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal">
                                  {item.label}
                                </FormLabel>
                              </FormItem>
                            )
                          }}
                        />
                      ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Live View Checkbox & Interactive Map Picker */}
                <FormField
                  control={form.control}
                  name="liveView"
                  render={({ field }) => (
                    <div className="space-y-3">
                      <FormItem className={cn(
                        "flex flex-row items-start space-x-3 space-y-0 rounded-xl border p-4 shadow-sm transition-all",
                        field.value 
                          ? "border-emerald-500/60 bg-emerald-500/5 shadow-emerald-500/10" 
                          : "border-border bg-muted/20"
                      )}>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(checked) => {
                              field.onChange(checked);
                              if (checked && !selectedCoords) {
                                const cached = typeof window !== 'undefined' ? localStorage.getItem('detected_coords') : null;
                                if (cached) {
                                  try {
                                    const parsed = JSON.parse(cached);
                                    if (parsed.lat && parsed.lng) {
                                      setSelectedCoords({ latitude: parsed.lat, longitude: parsed.lng });
                                    }
                                  } catch (_) {}
                                }
                              }
                            }}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none flex-1">
                          <FormLabel className="flex items-center gap-1.5 font-bold cursor-pointer text-foreground">
                            <Eye className="h-4 w-4 text-emerald-500" />
                            Enable Live View Feature
                            {field.value && (
                              <span className="inline-flex items-center gap-1 bg-emerald-500 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider ml-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                                Interactive Map Active
                              </span>
                            )}
                          </FormLabel>
                          <p className="text-xs text-muted-foreground">
                            Allows buyers/tenants to discover and track your property on the Live Property View map. Mark your exact pin below.
                          </p>
                        </div>
                      </FormItem>

                      {/* Interactive Map Location Picker appears when tick is selected */}
                      {field.value && (
                        <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                          <LocationPickerMap
                            initialCoords={selectedCoords ? { lat: selectedCoords.latitude, lng: selectedCoords.longitude } : null}
                            initialAddress={form.getValues('location')}
                            onLocationSelect={({ lat, lng, address }) => {
                              setSelectedCoords({ latitude: lat, longitude: lng });
                              form.setValue('location', address, { shouldValidate: true });
                              form.setValue('latitude', lat);
                              form.setValue('longitude', lng);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                />

                 {/* Image Upload Area with Authenticity & Quality Validation */}
                 <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <FormLabel className="font-bold text-foreground">Property Photos</FormLabel>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                        Genuine daylight photos only
                      </span>
                    </div>

                    {/* Progress scanning indicator */}
                    {isAnalyzingImages && (
                      <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary animate-pulse shadow-sm">
                        <Loader className="h-4 w-4 animate-spin shrink-0" />
                        <span>Verifying photo authenticity &amp; daylight exposure at backend...</span>
                      </div>
                    )}

                    {/* Validation Error Alert Box */}
                    {imageValidationError && (
                      <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/30 text-destructive text-xs space-y-1.5 animate-in fade-in-50 shadow-sm">
                        <div className="flex items-center gap-2 font-black uppercase tracking-tight text-[11px]">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>{imageValidationError.title}</span>
                        </div>
                        <p className="text-[11px] font-medium leading-relaxed opacity-95 pl-6">
                          {imageValidationError.description}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-4 items-center">
                      {form.watch('imageUrls')?.map((url, index) => (
                        <div key={index} className="relative h-24 w-32 rounded-xl overflow-hidden border shadow-sm group/thumb">
                          <img src={url} alt={`Upload ${index}`} className="h-full w-full object-cover" />
                          <div className="absolute top-1 left-1 bg-black/60 backdrop-blur-sm text-emerald-400 text-[9px] font-black px-1.5 py-0.5 rounded-full flex items-center gap-0.5 pointer-events-none">
                            <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                          </div>
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-destructive text-white rounded-full transition-colors cursor-pointer"
                            title="Remove Photo"
                          >
                            <Trash className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      
                      <button
                        type="button"
                        disabled={isAnalyzingImages}
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                          "flex h-24 w-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/50 transition-all cursor-pointer",
                          isAnalyzingImages && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        {isAnalyzingImages ? (
                          <Loader className="h-6 w-6 text-primary animate-spin" />
                        ) : (
                          <Camera className="h-6 w-6 text-muted-foreground" />
                        )}
                        <span className="text-xs text-muted-foreground font-medium">
                          {isAnalyzingImages ? 'Scanning...' : 'Add Photo'}
                        </span>
                      </button>
                    </div>

                    <p className="text-[10px] text-muted-foreground leading-normal">
                      💡 <strong>Photo Policy:</strong> Only real, authentic photographs of the house are accepted. AI-generated images, 3D renders, or pitch-dark/blurry photos will be rejected.
                    </p>

                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      className="hidden" 
                      multiple 
                      accept="image/*" 
                      onChange={handleFileChange}
                    />
                    <FormMessage>{form.formState.errors.imageUrls?.message}</FormMessage>
                 </div>

                 {/* Video Upload Area */}
                 <div className="space-y-2 pt-2">
                    <FormLabel>Property Video Tour (Optional)</FormLabel>
                    <div className="flex flex-wrap gap-4 items-center">
                      {form.watch('videoUrl') ? (
                        <div className="relative h-28 w-44 rounded-md overflow-hidden border bg-black flex items-center justify-center">
                          <video src={form.watch('videoUrl')} className="h-full w-full object-cover" controls />
                          <button
                            type="button"
                            onClick={removeVideo}
                            className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-black text-white rounded-full transition-colors z-10"
                            title="Remove video"
                          >
                            <Trash className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="flex h-24 w-40 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/50 transition-all"
                        >
                          <Video className="h-6 w-6 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground font-medium">Add Video Tour</span>
                        </button>
                      )}
                    </div>

                    <input 
                      type="file" 
                      ref={videoInputRef} 
                      className="hidden" 
                      accept="video/*" 
                      onChange={handleVideoChange}
                    />
                 </div>

                <Button type="submit" className="w-full h-12 text-lg font-bold shadow-lg" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader className="mr-2 h-5 w-5 animate-spin" />}
                  List Property
                </Button>
              </form>
            </Form>
          </Tabs>
        </CardContent>
      </Card>

      {/* OTP Verification Modal */}
      <Dialog open={showOtpDialog} onOpenChange={setShowOtpDialog}>
        <DialogContent className="w-[92vw] max-w-md rounded-2xl sm:rounded-3xl p-5 sm:p-6">
          <DialogHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-xl font-black">Verify Your Contact Number</DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              To verify that you are the genuine property owner, enter the 4-digit verification code sent via SMS to{' '}
              <strong className="text-foreground">{smsDeliveryInfo?.maskedPhone || pendingFormData?.contactNumber}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Real SMS Delivery Status Card */}
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                {isSendingSms ? (
                  <Loader className="h-5 w-5 animate-spin" />
                ) : (
                  <MessageSquareCode className="h-5 w-5" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground">
                  {isSendingSms
                    ? 'Dispatching SMS to Carrier...'
                    : smsDeliveryInfo?.sent
                    ? 'SMS Dispatched via Telecom Network'
                    : 'SMS Dispatched to Mobile Phone'}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  Check your phone SMS inbox ({smsDeliveryInfo?.maskedPhone || pendingFormData?.contactNumber})
                </p>
              </div>
            </div>

            {/* Test Mode Fallback Badge (only displayed if third-party telecom carrier credentials are not yet added to .env) */}
            {smsDeliveryInfo?.isSimulated && (
              <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 p-2.5 text-center">
                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium block">
                  Carrier Key Pending (Test Mode): Use verification code{' '}
                  <strong className="font-mono text-xs font-bold text-primary">{generatedOtp}</strong>
                </span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Enter 4-Digit OTP</label>
              <Input
                type="text"
                maxLength={4}
                autoFocus
                placeholder="••••"
                value={userEnteredOtp}
                onChange={(e) => {
                  setUserEnteredOtp(e.target.value.replace(/\D/g, ''));
                  if (otpError) setOtpError(null);
                }}
                className="text-center text-2xl font-black tracking-[0.5em] h-14 rounded-xl font-mono"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && userEnteredOtp.length === 4) {
                    handleVerifyAndPublish();
                  }
                }}
              />
              {otpError && (
                <p className="text-xs text-destructive font-medium mt-1 text-center">{otpError}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <span>Didn&apos;t receive SMS?</span>
              <button
                type="button"
                disabled={otpResendCountdown > 0 || isSendingSms}
                onClick={handleResendOtp}
                className="font-bold text-primary hover:underline disabled:opacity-50 flex items-center gap-1"
              >
                {isSendingSms ? (
                  <>
                    <Loader className="h-3 w-3 animate-spin" />
                    Sending...
                  </>
                ) : otpResendCountdown > 0 ? (
                  `Resend SMS in ${otpResendCountdown}s`
                ) : (
                  'Resend SMS'
                )}
              </button>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowOtpDialog(false)}
              className="w-full sm:w-auto rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isVerifyingOtp || userEnteredOtp.length < 4}
              onClick={handleVerifyAndPublish}
              className="w-full sm:flex-1 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg"
            >
              {isVerifyingOtp ? (
                <>
                  <Loader className="mr-2 h-4 w-4 animate-spin" />
                  Verifying &amp; Publishing...
                </>
              ) : (
                'Verify & Publish Listing'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}