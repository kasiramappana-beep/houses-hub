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
import { doc, collection, GeoPoint } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Loader, Plus, Trash, Image as ImageIcon, Camera } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { amenities, bhkTypes, propertyTypes } from '@/lib/data-options';
import { useState, useRef } from 'react';
import { propertyFormSchema } from '@/lib/validations/property';
import { geocodeAddress } from '@/app/actions/geocode';

type PropertyFormValues = z.infer<typeof propertyFormSchema>;

export default function ListPropertyPage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'rental' | 'sale'>('rental');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: {
      listingType: 'rental',
      title: '',
      description: '',
      location: '',
      amenities: [],
      imageUrls: [],
      monthlyRent: 0,
      deposit: 0,
      bhkType: undefined,
      leaseDuration: 12,
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const currentImages = form.getValues('imageUrls') || [];
    const newImages: string[] = [...currentImages];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      
      const promise = new Promise<string>((resolve) => {
        reader.onloadend = () => {
          resolve(reader.result as string);
        };
      });

      reader.readAsDataURL(file);
      const dataUrl = await promise;
      newImages.push(dataUrl);
    }

    form.setValue('imageUrls', newImages, { shouldValidate: true });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (index: number) => {
    const currentImages = form.getValues('imageUrls');
    const newImages = currentImages.filter((_, i) => i !== index);
    form.setValue('imageUrls', newImages, { shouldValidate: true });
  };

  const onSubmit = async (data: PropertyFormValues) => {
    if (!firestore || !user) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'You must be logged in to list a property.',
      });
      return;
    }

    let coords;
    try {
      coords = await geocodeAddress({ address: data.location });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Invalid Location',
        description: 'The address could not be verified. Please check the location and try again.',
      });
      form.setError('location', {
        type: 'manual',
        message: 'Address verification failed. Please try a more specific address.',
      });
      return;
    }

    try {
      const collectionName = data.listingType === 'rental' ? 'rental_properties' : 'sale_properties';
      const newDocRef = doc(collection(firestore, collectionName));
      
      /**
       * STEP 2 COMPLIANCE
       * Constructing document according to the required schema architecture.
       */
      const docData: any = {
        propertyId: newDocRef.id,         // Unique Identifier (String)
        id: newDocRef.id,                 // Internal Reference
        ownerId: user.uid,
        title: data.title,                // Title (String)
        location: new GeoPoint(coords.latitude, coords.longitude), // Geopoint (latitude, longitude)
        addressString: data.location,      // Readable address
        registrationType: data.listingType === 'rental' ? (data as any).bhkType.includes('Penthouse') ? 'penthouse' : 'flat' : (data as any).propertyType, // Enum: 'flat', 'penthouse'
        configuration: data.listingType === 'rental' ? (data as any).bhkType : `${(data as any).builtUpArea} SQFT`, // e.g., '2BHK', '3BHK'
        status: 'available',              // Status ('available')
        description: data.description,
        amenities: data.amenities,
        createdAt: new Date().toISOString(),
        imageIds: data.imageUrls,
        listingType: data.listingType,
        ...(data.listingType === 'rental' ? {
          monthlyRent: (data as any).monthlyRent,
          deposit: (data as any).deposit,
          leaseDuration: (data as any).leaseDuration
        } : {
          salePrice: (data as any).salePrice,
          builtUpArea: (data as any).builtUpArea
        })
      };

      setDocumentNonBlocking(newDocRef, docData, { merge: true });

      toast({
        title: 'Property Listed!',
        description: 'Your property is now live and Step 2 compliant.',
      });
      
      router.push(`/properties/${newDocRef.id}`);
    } catch (error: any) {
      console.error("Error listing property:", error);
      toast({
        variant: 'destructive',
        title: 'Listing Failed',
        description: 'There was a problem listing your property. Please try again.',
      });
    }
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
    )
  }

  const handleTabChange = (value: string) => {
    const newTab = value as 'rental' | 'sale';
    setActiveTab(newTab);
    form.reset({
        listingType: newTab,
        title: '',
        description: '',
        location: '',
        amenities: [],
        imageUrls: [],
        ...(newTab === 'rental' ? {
            monthlyRent: 0,
            deposit: 0,
            bhkType: undefined,
            leaseDuration: 12,
        } : {
            salePrice: 0,
            propertyType: undefined,
            builtUpArea: 0,
        })
    });
  }

  return (
    <div className="container mx-auto max-w-3xl py-12">
      <Card className="shadow-xl">
        <CardHeader>
          <CardTitle className="font-headline text-3xl">List a New Property</CardTitle>
          <CardDescription>Enter details to create a Step 2 compliant property record.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="rental">For Rent</TabsTrigger>
              <TabsTrigger value="sale">For Sale</TabsTrigger>
            </TabsList>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <TabsContent value="rental" forceMount={activeTab === 'rental'} className={activeTab !== 'rental' ? 'hidden' : ''}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="monthlyRent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Monthly Rent (₹)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 25000" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deposit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Security Deposit (₹)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 50000" {...field} /></FormControl>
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
                            <FormControl><SelectTrigger><SelectValue placeholder="Select configuration" /></SelectTrigger></FormControl>
                            <SelectContent>
                              {bhkTypes.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}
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
                          <FormLabel>Lease Duration (Months)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 11" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="sale" forceMount={activeTab === 'sale'} className={activeTab !== 'sale' ? 'hidden' : ''}>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                     <FormField
                      control={form.control}
                      name="salePrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sale Price (₹)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 8500000" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="propertyType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Registration Type</FormLabel>
                           <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select registration type" /></SelectTrigger></FormControl>
                            <SelectContent>
                              {propertyTypes.map(type => <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>)}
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
                          <FormLabel>Built-up Area (sqft)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 1200" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                <div className="space-y-6">
                    <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Property Title</FormLabel>
                        <FormControl><Input placeholder="e.g., Spacious 3BHK in Gopalapuram" {...field} /></FormControl>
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
                        <FormControl><Textarea placeholder="Describe your property." {...field} className="min-h-[120px]" /></FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Geographic Location (Address)</FormLabel>
                        <FormControl><Input placeholder="e.g., Gopalapuram, Andhra Pradesh 534316" {...field} /></FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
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
                                            (field.value || [])?.filter(
                                              (value) => value !== item.id
                                            )
                                          )
                                    }}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal capitalize">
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

                 <div className="space-y-4">
                    <FormLabel className="flex items-center gap-2">
                        <ImageIcon size={18} /> Property Images
                    </FormLabel>
                    
                    <div className="flex flex-wrap gap-4">
                      {form.watch('imageUrls')?.map((url, index) => (
                        <div key={index} className="relative h-24 w-32 group overflow-hidden rounded-md border shadow-sm">
                          <img src={url} alt={`Upload ${index}`} className="h-full w-full object-cover" />
                          <Button 
                            type="button" 
                            variant="destructive" 
                            size="icon" 
                            className="absolute right-1 top-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => removeImage(index)}
                          >
                            <Trash className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex h-24 w-32 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/50 transition-all"
                      >
                        <Camera className="h-6 w-6 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground font-medium">Add Photo</span>
                      </button>
                    </div>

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

                <Button type="submit" className="w-full h-12 text-lg" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader className="mr-2 h-5 w-5 animate-spin" />}
                  List Property
                </Button>
              </form>
            </Form>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}