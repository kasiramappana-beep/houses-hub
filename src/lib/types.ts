export type Amenity = 'pool' | 'gym' | 'parking' | 'wifi' | 'pet-friendly' | 'balcony' | 'garden';
export type PropertyStatus = 'available' | 'rented' | 'sold';
export type BHKType = '1BHK' | '2BHK' | '3BHK' | '4BHK+';
export type PropertyType = 'flat' | 'villa' | 'house' | 'penthouse';
export type ListingType = 'rental' | 'sale';

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

type BaseProperty = {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  location: string;
  geoPoint: GeoPoint;
  amenities: Amenity[];
  status: PropertyStatus;
  imageIds: string[];
  '360ImageUrls'?: string[];
  createdAt: string;
};

export type RentalProperty = BaseProperty & {
  listingType: 'rental';
  monthlyRent: number;
  deposit: number;
  bhkType: BHKType;
  leaseDuration: number; // in months
};

export type SaleProperty = BaseProperty & {
  listingType: 'sale';
  salePrice: number;
  propertyType: PropertyType;
  builtUpArea: number; // in sqft
};

export type Property = RentalProperty | SaleProperty;

export type User = {
  userId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  avatarId?: string;
};

export type RentCategory = {
  id: string;
  title: string;
  imageId: string;
  price: number;
};
