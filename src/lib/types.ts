

export type Amenity = 'pool' | 'gym' | 'parking' | 'wifi' | 'pet-friendly' | 'balcony' | 'garden';
export type PropertyStatus = 'available' | 'rented' | 'sold';
export type BHKType = '1BHK' | '2BHK' | '3BHK' | '4BHK+';
export type RegistrationType = 'flat' | 'penthouse' | 'house' | 'villa';
export type ListingType = 'rental' | 'sale';

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

/**
 * STEP 2 STANDARDIZED SCHEMA
 * Every property document MUST include these core fields.
 */
type BaseProperty = {
  id: string;            // Internal Firestore ID
  propertyId?: string;    // Unique Identifier (String)
  ownerId: string;       // UID of the owner
  title: string;         // Property Title
  description?: string;  // Description
  location?: string | GeoPoint; // String or GeoPoint
  geoPoint?: GeoPoint; // Geopoint (latitude, longitude)
  addressString?: string; // Readable location/address
  registrationType?: RegistrationType; // Enum: 'flat', 'penthouse', etc.
  propertyType?: RegistrationType;
  configuration?: string; // Layout description (e.g., '2BHK')
  bhkType?: BHKType;
  status: PropertyStatus;   // Status string
  amenities: Amenity[];
  imageIds: string[];
  createdAt: string;
  contactNumber?: string;
  contactEmail?: string;
  aadhaarNumber?: string;
  liveView?: boolean;     // When true, property appears on the Live Property Map
  videoUrl?: string;      // Video tour URL or data URL
  videoUrls?: string[];   // Multiple video URLs if applicable
};

export type RentalProperty = BaseProperty & {
  listingType: 'rental';
  monthlyRent: number;
  deposit: number;
  leaseDuration: number;
};

export type SaleProperty = BaseProperty & {
  listingType: 'sale';
  salePrice: number;
  builtUpArea: number;
};

export type Property = RentalProperty | SaleProperty;

export type User = {
  userId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  aadharNumber?: string;
  avatarId?: string;
  wishlist?: string[];
};

export type RentCategory = {
  id: string;
  title: string;
  imageId: string;
  price: number;
};