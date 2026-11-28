import { z } from 'zod';

const baseSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  location: z.string().min(3, 'Location is required'),
  contactNumber: z
    .string({ required_error: 'Contact mobile number is required.' })
    .min(10, 'Contact mobile number must be at least 10 digits'),
  contactEmail: z
    .string({ required_error: 'Contact email address is required.' })
    .email('Please enter a valid contact email address.'),
  amenities: z.array(z.string()).min(1, 'Select at least one amenity'),
  imageUrls: z.array(z.string()).min(1, 'At least one image is required'),
  videoUrl: z.string().optional(),
  videoUrls: z.array(z.string()).optional(),
  liveView: z.boolean().default(false),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

const rentalSchema = baseSchema.extend({
  listingType: z.literal('rental'),
  monthlyRent: z.coerce.number().min(1, 'Monthly rent is required'),
  deposit: z.coerce.number().min(1, 'Deposit is required'),
  bhkType: z.string({ required_error: 'BHK type is required.' }),
  leaseDuration: z.coerce.number().min(1, 'Lease duration is required'),
  aadhaarNumber: z.string().optional(),
});

const saleSchema = baseSchema.extend({
  listingType: z.literal('sale'),
  salePrice: z.coerce.number().min(1, 'Sale price is required'),
  propertyType: z.string({ required_error: 'Property type is required.' }),
  builtUpArea: z.coerce.number().min(100, 'Built-up area must be at least 100 sqft'),
  bhkType: z.string({ required_error: 'BHK configuration is required.' }),
  aadhaarNumber: z
    .string({ required_error: '12-digit Aadhaar number is required for selling property.' })
    .min(12, 'Aadhaar number must be at least 12 digits')
    .refine((val) => val.replace(/\s+/g, '').length === 12 && /^\d{12}$/.test(val.replace(/\s+/g, '')), {
      message: 'Aadhaar number must contain exactly 12 digits.',
    }),
});

export const propertyFormSchema = z.discriminatedUnion('listingType', [rentalSchema, saleSchema]);

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;
