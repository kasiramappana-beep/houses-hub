'use client';

import { useForm, useFieldArray } from 'react-hook-form';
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
import { doc, collection, serverTimestamp } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Loader, Plus, Trash, Image as ImageIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { amenities, bhkTypes, propertyTypes } from '@/lib/data-options';
import { useState } from 'react';
import { propertyFormSchema } from '@/lib/validations/property';
import { geocodeAddress } from '@/app/actions/geocode';

type PropertyFormValues = z.infer<typeof propertyFormSchema>;

export default function ListPropertyPage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'rental' | 'sale'>('rental');

  const form = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: {
      listingType: 'rental',
      title: '',
      description: '',
      location: '',
      amenities: [],
      imageUrls: [{ value: '' }],
      monthlyRent: 0,
      deposit: 0,
      bhkType: undefined,
      leaseDuration: 12,
    },
  });

  const { fields, append, remove } = useFieldArray({
    name: "imageUrls",
    control: form.control,
  });

  const onSubmit = async (data: PropertyFormValues) => {
    if (!firestore || !user) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'You must be logged in to list a property.',
      });
      return;
    }

    let geoPoint;
    try {
      geoPoint = await geocodeAddress({ address: data.location });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Invalid Location',
        description: 'The address could not be verified. Please check the location and try again.',
      });
      form.setError('location', {
        type: 'manual',
        message: 'Could not verify this address.',
      });
      return;
    }

    try {
      const collectionName = data.listingType === 'rental' ? 'rental_properties' : 'sale_properties';
      const newDocRef = doc(collection(firestore, collectionName));
      
      const docData: any = {
        ...data,
        id: newDocRef.id,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        geoPoint: geoPoint, 
        status: 'available',
        imageIds: data.imageUrls.map(url => url.value).filter(val => val !== '')
      };
      
      delete docData.imageUrls;

      // Optimistic save
      setDocumentNonBlocking(newDocRef, docData, { merge: true });

      toast({
        title: 'Property Listed!',
        description: 'Your property is now live on Houses Hub.',
      });
      
      // Redirect to the new property detail page immediately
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
        imageUrls: [{ value: '' }],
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
          <CardDescription>Enter the details of your property to attract potential buyers or tenants in India.</CardDescription>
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
                          <FormLabel>BHK Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select BHK type" /></SelectTrigger></FormControl>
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
                          <FormLabel>Property Type</FormLabel>
                           <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select property type" /></SelectTrigger></FormControl>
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
                        <FormControl><Input placeholder="e.g., Luxury 3BHK in Bandra West" {...field} /></FormControl>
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
                        <FormControl><Textarea placeholder="Describe your property in detail (neighborhood, nearby amenities, etc.)" {...field} className="min-h-[120px]" /></FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Location</FormLabel>
                        <FormControl><Input placeholder="e.g., Bandra, Mumbai 400050" {...field} /></FormControl>
                        <CardDescription>Enter a full address or area name with pin code.</CardDescription>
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
                        <ImageIcon size={18} /> Property Images (URLs)
                    </FormLabel>
                    <div className="grid grid-cols-1 gap-4">
                    {fields.map((field, index) => (
                        <div key={field.id} className="space-y-2 rounded-lg border p-4 bg-muted/30">
                            <FormField
                            control={form.control}
                            name={`imageUrls.${index}.value`}
                            render={({ field: inputField }) => (
                                <FormItem>
                                <FormControl>
                                    <div className="flex items-center gap-2">
                                    <Input {...inputField} placeholder="Paste image URL (e.g. Unsplash or Imgur link)" />
                                    {index > 0 && (
                                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                        <Trash className="h-4 w-4" />
                                        </Button>
                                    )}
                                    </div>
                                </FormControl>
                                <FormMessage />
                                {inputField.value && (
                                    <div className="mt-2 flex items-center gap-4">
                                        <div className="relative h-24 w-36 overflow-hidden rounded-md border shadow-sm">
                                            <img 
                                                src={inputField.value} 
                                                alt={`Preview ${index + 1}`} 
                                                className="h-full w-full object-cover"
                                                onError={(e) => {
                                                    e.currentTarget.style.display = 'none';
                                                }}
                                            />
                                        </div>
                                        <span className="text-xs text-muted-foreground">Image Preview</span>
                                    </div>
                                )}
                                </FormItem>
                            )}
                            />
                        </div>
                    ))}
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => append({ value: "" })}
                    >
                        <Plus className="mr-2 h-4 w-4" /> Add Another Image
                    </Button>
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
