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
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Loader, Plus, Trash } from 'lucide-react';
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
      const docData: any = {
        ...data,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        geoPoint: geoPoint, 
        status: 'available',
        imageIds: data.imageUrls.map(url => url.value)
      };
      
      delete docData.imageUrls;

      await addDoc(collection(firestore, collectionName), docData);

      toast({
        title: 'Property Listed!',
        description: 'Your property has been successfully listed.',
      });
      router.push('/');
    } catch (error: any) {
      console.error("Error listing property:", error);
      toast({
        variant: 'destructive',
        title: 'Listing Failed',
        description: error.message || 'There was a problem listing your property.',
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
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-3xl">List a New Property</CardTitle>
          <CardDescription>Fill out the details below to put your property on the market.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="rental">For Rent</TabsTrigger>
              <TabsTrigger value="sale">For Sale</TabsTrigger>
            </TabsList>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-8">
                <TabsContent value="rental" forceMount={activeTab === 'rental'}>
                  <div className="space-y-6">
                    <FormField
                      control={form.control}
                      name="monthlyRent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Monthly Rent (INR)</FormLabel>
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
                          <FormLabel>Security Deposit (INR)</FormLabel>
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
                          <FormControl><Input type="number" placeholder="e.g., 12" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="sale" forceMount={activeTab === 'sale'}>
                   <div className="space-y-6">
                     <FormField
                      control={form.control}
                      name="salePrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sale Price (INR)</FormLabel>
                          <FormControl><Input type="number" placeholder="e.g., 5000000" {...field} /></FormControl>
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
                          <FormControl><Input type="number" placeholder="e.g., 1500" {...field} /></FormControl>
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
                        <FormControl><Input placeholder="e.g., Modern Downtown Apartment" {...field} /></FormControl>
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
                        <FormControl><Textarea placeholder="Describe your property in detail..." {...field} /></FormControl>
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
                        <FormControl><Input placeholder="e.g., Mumbai, Maharashtra" {...field} /></FormControl>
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

                 <div>
                    <FormLabel>Image URLs</FormLabel>
                    {fields.map((field, index) => (
                        <FormField
                        control={form.control}
                        key={field.id}
                        name={`imageUrls.${index}.value`}
                        render={({ field }) => (
                            <FormItem>
                            <FormControl>
                                <div className="flex items-center gap-2 mt-2">
                                <Input {...field} placeholder="https://example.com/image.jpg" />
                                {index > 0 && (
                                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                    <Trash className="h-4 w-4" />
                                    </Button>
                                )}
                                </div>
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => append({ value: "" })}
                    >
                        <Plus className="mr-2 h-4 w-4" /> Add Image
                    </Button>
                 </div>

                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader className="mr-2 h-4 w-4 animate-spin" />}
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
