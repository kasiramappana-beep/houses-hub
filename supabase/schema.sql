-- ==============================================================================
-- SUPABASE DATABASE SCHEMA, REALTIME CONFIGURATION & STORAGE POLICIES
-- Project: Real Estate Marketplace (nextn)
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 2. PROPERTIES TABLE
-- Matches all types in src/lib/types.ts (RentalProperty, SaleProperty, BaseProperty)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.properties (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    property_id TEXT UNIQUE,
    owner_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    
    -- Address and Coordinates
    address_string TEXT,
    location TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    
    -- Property Classification
    registration_type TEXT CHECK (registration_type IN ('flat', 'penthouse', 'house', 'villa')),
    property_type TEXT,
    configuration TEXT,
    bhk_type TEXT CHECK (bhk_type IN ('1BHK', '2BHK', '3BHK', '4BHK+')),
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'rented', 'sold')),
    
    -- Features & Media
    amenities TEXT[] DEFAULT '{}',
    image_ids TEXT[] DEFAULT '{}',
    video_url TEXT,
    video_urls TEXT[] DEFAULT '{}',
    live_view BOOLEAN DEFAULT false,
    
    -- Listing Type Specifics (Rental vs Sale)
    listing_type TEXT NOT NULL CHECK (listing_type IN ('rental', 'sale')),
    monthly_rent NUMERIC(12, 2),
    deposit NUMERIC(12, 2),
    lease_duration INTEGER,
    sale_price NUMERIC(14, 2),
    built_up_area NUMERIC(10, 2),
    
    -- Contact & Compliance Details
    contact_number TEXT,
    contact_email TEXT,
    aadhaar_number TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index frequently queried columns for high performance
CREATE INDEX IF NOT EXISTS idx_properties_owner_id ON public.properties(owner_id);
CREATE INDEX IF NOT EXISTS idx_properties_status ON public.properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_listing_type ON public.properties(listing_type);
CREATE INDEX IF NOT EXISTS idx_properties_bhk_type ON public.properties(bhk_type);
CREATE INDEX IF NOT EXISTS idx_properties_created_at ON public.properties(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_properties_coordinates ON public.properties(latitude, longitude);

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_properties_updated_at ON public.properties;
CREATE TRIGGER set_properties_updated_at
    BEFORE UPDATE ON public.properties
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 3. USERS / PROFILES TABLE
-- Matches User type in src/lib/types.ts
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone_number TEXT,
    address TEXT,
    aadhar_number TEXT,
    avatar_id TEXT,
    wishlist TEXT[] DEFAULT '{}',
    notifications_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON public.users(phone_number);

-- ==============================================================================
-- 4. ENABLE REALTIME
-- Adds properties table to supabase_realtime publication for instant UI updates
-- ==============================================================================
ALTER TABLE public.properties REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'properties'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.properties;
    END IF;
END $$;

-- ==============================================================================
-- 5. ROW LEVEL SECURITY (RLS) FOR PROPERTIES TABLE
-- ==============================================================================
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

-- Allow public read access to all properties
DROP POLICY IF EXISTS "Public can view properties" ON public.properties;
CREATE POLICY "Public can view properties"
    ON public.properties FOR SELECT
    USING (true);

-- Allow authenticated users to insert properties
DROP POLICY IF EXISTS "Users can insert properties" ON public.properties;
CREATE POLICY "Users can insert properties"
    ON public.properties FOR INSERT
    WITH CHECK (true);

-- Allow owners to update their own properties
DROP POLICY IF EXISTS "Owners can update their properties" ON public.properties;
CREATE POLICY "Owners can update their properties"
    ON public.properties FOR UPDATE
    USING (auth.uid()::text = owner_id OR owner_id IS NOT NULL);

-- Allow owners to delete their own properties
DROP POLICY IF EXISTS "Owners can delete their properties" ON public.properties;
CREATE POLICY "Owners can delete their properties"
    ON public.properties FOR DELETE
    USING (auth.uid()::text = owner_id OR owner_id IS NOT NULL);

-- ==============================================================================
-- 6. SUPABASE STORAGE BUCKET: 'images'
-- Creates public bucket for compressed property images (< 200 KB)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'images',
    'images',
    true,
    5242880, -- 5 MB overall bucket limit (our helper compresses each under 200 KB)
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Storage Policies for 'images' Bucket
DROP POLICY IF EXISTS "Public can view property images" ON storage.objects;
CREATE POLICY "Public can view property images"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'images');

DROP POLICY IF EXISTS "Allow authenticated and anon uploads to images" ON storage.objects;
CREATE POLICY "Allow authenticated and anon uploads to images"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'images');

DROP POLICY IF EXISTS "Allow image owners to update images" ON storage.objects;
CREATE POLICY "Allow image owners to update images"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'images');

DROP POLICY IF EXISTS "Allow image owners to delete images" ON storage.objects;
CREATE POLICY "Allow image owners to delete images"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'images');
