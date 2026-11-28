import { NextResponse } from 'next/server';
import { getPropertyById, deleteProperty } from '@/db/queries';
import { properties as mockProperties } from '@/lib/data';
import { deleteMultiplePropertyImages } from '@/lib/supabase/storage';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const p = await getPropertyById(id);
    if (!p) {
      const mock = mockProperties.find(
        (item) => item.id === id || (item as any).propertyId === id
      );
      if (mock) {
        return NextResponse.json({ property: mock });
      }
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }
    
    const formatted = {
        id: p.id,
        propertyId: p.id,
        ownerId: p.owner_id,
        title: p.title,
        description: p.description,
        location: p.location,
        latitude: p.latitude,
        longitude: p.longitude,
        addressString: p.address_string,
        registrationType: p.registration_type,
        propertyType: p.property_type,
        configuration: p.configuration,
        bhkType: p.bhk_type,
        status: p.status,
        amenities: p.amenities,
        imageIds: p.image_ids,
        createdAt: p.created_at,
        contactNumber: p.contact_number,
        contactNumberVerified: p.contact_number_verified,
        isVerified: p.is_verified,
        verifiedAt: p.verified_at,
        liveView: p.live_view,
        listingType: p.listing_type,
        monthlyRent: p.monthly_rent,
        deposit: p.deposit,
        leaseDuration: p.lease_duration,
        salePrice: p.sale_price,
        builtUpArea: p.built_up_area
    };

    return NextResponse.json({ property: formatted });
  } catch (error) {
    const mock = mockProperties.find(
      (item) => item.id === id || (item as any).propertyId === id
    );
    if (mock) {
      return NextResponse.json({ property: mock });
    }
    return NextResponse.json({ error: 'Failed to fetch property' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    // 1. Fetch existing property to collect images
    const existing = await getPropertyById(id);
    let imageList: string[] = [];

    if (existing?.image_ids && Array.isArray(existing.image_ids)) {
      imageList = existing.image_ids;
    }

    // 2. Delete from database
    await deleteProperty(id);

    // 3. Delete from Supabase Realtime table if configured
    if (isSupabaseConfigured()) {
      await supabase.from('properties').delete().eq('id', id);
    }

    // 4. Delete images from Supabase Storage
    if (imageList.length > 0) {
      await deleteMultiplePropertyImages(imageList);
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error: any) {
    console.error('Error deleting property:', error);
    return NextResponse.json({ error: 'Failed to delete property' }, { status: 500 });
  }
}
