import { NextResponse } from 'next/server';
import { getProperties, getPropertiesByOwner, createProperty } from '@/db/queries';
import { properties as mockProperties } from '@/lib/data';

function formatProperty(p: any) {
  return {
    id: p.id,
    propertyId: p.id,
    ownerId: p.owner_id || p.ownerId,
    title: p.title,
    description: p.description,
    location: p.location,
    latitude: p.latitude,
    longitude: p.longitude,
    addressString: p.address_string || p.addressString,
    registrationType: p.registration_type || p.registrationType,
    propertyType: p.property_type || p.propertyType,
    configuration: p.configuration,
    bhkType: p.bhk_type || p.bhkType,
    status: p.status,
    amenities: p.amenities,
    imageIds: p.image_ids || p.imageIds,
    createdAt: p.created_at || p.createdAt,
    contactNumber: p.contact_number || p.contactNumber,
    contactNumberVerified: p.contact_number_verified || p.contactNumberVerified,
    isVerified: p.is_verified || p.isVerified,
    verifiedAt: p.verified_at || p.verifiedAt,
    liveView: p.live_view || p.liveView,
    listingType: p.listing_type || p.listingType,
    monthlyRent: p.monthly_rent || p.monthlyRent,
    deposit: p.deposit,
    leaseDuration: p.lease_duration || p.leaseDuration,
    salePrice: p.sale_price || p.salePrice,
    builtUpArea: p.built_up_area || p.builtUpArea
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') || undefined;
  const ownerId = searchParams.get('ownerId') || undefined;
  
  try {
    let properties;
    if (ownerId) {
      properties = await getPropertiesByOwner(ownerId, type);
    } else {
      properties = await getProperties(type);
    }
    
    if (!properties || properties.length === 0) {
      const fallback = type
        ? mockProperties.filter((p) => p.listingType === type)
        : mockProperties;
      return NextResponse.json({ properties: fallback.map(formatProperty) });
    }

    const formatted = properties.map(formatProperty);
    return NextResponse.json({ properties: formatted });
  } catch (error) {
    console.warn('Error fetching properties from db, using mock fallback:', (error as any)?.message || error);
    const fallback = type
      ? mockProperties.filter((p) => p.listingType === type)
      : mockProperties;
    return NextResponse.json({ properties: fallback.map(formatProperty) });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Backend Image Validation Guard
    const imageList = Array.isArray(body.imageIds) ? body.imageIds : Array.isArray(body.imageUrls) ? body.imageUrls : [];
    for (const img of imageList) {
      if (typeof img === 'string' && img.startsWith('data:image')) {
        // Enforce basic image size and payload integrity
        if (img.length < 500) {
          return NextResponse.json(
            { error: 'Upload the proper and genuine images' },
            { status: 400 }
          );
        }
      }
    }

    await createProperty(body);
    return NextResponse.json({ success: true, propertyId: body.id });
  } catch (error) {
    console.error('Error creating property:', error);
    return NextResponse.json({ error: 'Failed to create property' }, { status: 500 });
  }
}
