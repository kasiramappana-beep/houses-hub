import { z } from 'zod';

const baseSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  location: z.string().min(3, 'Location is required'),
  amenities: z.array(z.string()).min(1, 'Select at least one amenity'),
  imageUrls: z.array(z.object({ value: z.string().url('Must be a valid URL') })).min(1, 'At least one image URL is required'),
});

const rentalSchema = baseSchema.extend({
  listingType: z.literal('rental'),
  monthlyRent: z.coerce.number().min(1, 'Monthly rent is required'),
  deposit: z.coerce.number().min(1, 'Deposit is required'),
  bhkType: z.string({ required_error: 'BHK type is required.' }),
  leaseDuration: z.coerce.number().min(1, 'Lease duration is required'),
});

const saleSchema = baseSchema.extend({
  listingType: z.literal('sale'),
  salePrice: z.coerce.number().min(1, 'Sale price is required'),
  propertyType: z.string({ required_error: 'Property type is required.' }),
  builtUpArea: z.coerce.number().min(100, 'Built-up area must be at least 100 sqft'),
});

export const propertyFormSchema = z.discriminatedUnion('listingType', [rentalSchema, saleSchema]);

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;
