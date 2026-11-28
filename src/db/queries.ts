import sql from './index';

export async function getUser(userId: string) {
  try {
    const result = await sql`SELECT * FROM users WHERE id = ${userId}`;
    return result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('getUser error (db offline):', (err as any)?.message || err);
    return null;
  }
}

export async function getUserByEmail(email: string) {
  try {
    const result = await sql`SELECT * FROM users WHERE email = ${email}`;
    return result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('getUserByEmail error (db offline):', (err as any)?.message || err);
    return null;
  }
}

export async function createUser(data: any) {
  try {
    await sql`
      INSERT INTO users (
        id, name, email, phone_number, address, aadhar_number, password_hash
      ) VALUES (
        ${data.id}, ${data.name}, ${data.email}, ${data.phoneNumber}, ${data.address}, ${data.aadharNumber}, ${data.passwordHash}
      )
    `;
  } catch (err) {
    console.warn('createUser error (db offline):', (err as any)?.message || err);
  }
}

export async function getProperties(listingType?: string) {
  try {
    if (listingType) {
      return await sql`SELECT * FROM properties WHERE listing_type = ${listingType} ORDER BY created_at DESC`;
    }
    return await sql`SELECT * FROM properties ORDER BY created_at DESC`;
  } catch (err) {
    console.warn('getProperties error (db offline):', (err as any)?.message || err);
    return [];
  }
}

export async function getPropertiesByOwner(ownerId: string, listingType?: string) {
  try {
    if (listingType) {
      return await sql`SELECT * FROM properties WHERE owner_id = ${ownerId} AND listing_type = ${listingType} ORDER BY created_at DESC`;
    }
    return await sql`SELECT * FROM properties WHERE owner_id = ${ownerId} ORDER BY created_at DESC`;
  } catch (err) {
    console.warn('getPropertiesByOwner error (db offline):', (err as any)?.message || err);
    return [];
  }
}

export async function getPropertyById(propertyId: string) {
  try {
    const result = await sql`SELECT * FROM properties WHERE id = ${propertyId}`;
    return result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('getPropertyById error (db offline):', (err as any)?.message || err);
    return null;
  }
}

export async function createProperty(data: any) {
  try {
    await sql`
      INSERT INTO properties (
        id, owner_id, title, description, location, latitude, longitude,
        address_string, registration_type, property_type, configuration,
        bhk_type, status, amenities, image_ids, contact_number,
        contact_number_verified, is_verified, verified_at, live_view,
        listing_type, monthly_rent, deposit, lease_duration, sale_price, built_up_area
      ) VALUES (
        ${data.id}, ${data.ownerId}, ${data.title}, ${data.description}, ${data.location}, ${data.latitude || null}, ${data.longitude || null},
        ${data.addressString}, ${data.registrationType}, ${data.propertyType}, ${data.configuration},
        ${data.bhkType}, ${data.status}, ${data.amenities}, ${data.imageIds}, ${data.contactNumber},
        ${data.contactNumberVerified}, ${data.isVerified}, ${data.verifiedAt ? new Date(data.verifiedAt) : null}, ${data.liveView},
        ${data.listingType}, ${data.monthlyRent || null}, ${data.deposit || null}, ${data.leaseDuration || null}, ${data.salePrice || null}, ${data.builtUpArea || null}
      )
    `;
  } catch (err) {
    console.warn('createProperty error (db offline):', (err as any)?.message || err);
  }
}

export async function deleteProperty(propertyId: string) {
  try {
    const result = await sql`DELETE FROM properties WHERE id = ${propertyId} RETURNING *`;
    return result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('deleteProperty error (db offline):', (err as any)?.message || err);
    return null;
  }
}

export async function updateUser(userId: string, data: { name?: string; email?: string; phoneNumber?: string; address?: string }) {
  try {
    const result = await sql`
      UPDATE users 
      SET 
        name = COALESCE(${data.name || null}, name),
        email = COALESCE(${data.email || null}, email),
        phone_number = COALESCE(${data.phoneNumber || null}, phone_number),
        address = COALESCE(${data.address || null}, address),
        updated_at = NOW()
      WHERE id = ${userId}
      RETURNING *
    `;
    return result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('updateUser error (db offline):', (err as any)?.message || err);
    return null;
  }
}



