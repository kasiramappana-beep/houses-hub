CREATE TABLE users (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone_number VARCHAR(20),
  address TEXT,
  aadhar_number VARCHAR(12),
  password_hash TEXT,
  role TEXT[] DEFAULT '{"buyer"}',
  avatar_id VARCHAR(255),
  wishlist TEXT[] DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE properties (
  id VARCHAR(255) PRIMARY KEY,
  owner_id VARCHAR(255) REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  location VARCHAR(255),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  address_string TEXT,
  registration_type VARCHAR(50),
  property_type VARCHAR(50),
  configuration VARCHAR(50),
  bhk_type VARCHAR(20),
  status VARCHAR(20) DEFAULT 'available',
  amenities TEXT[] DEFAULT '{}',
  image_ids TEXT[] DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  contact_number VARCHAR(20),
  contact_number_verified BOOLEAN DEFAULT false,
  is_verified BOOLEAN DEFAULT false,
  verified_at TIMESTAMP,
  live_view BOOLEAN DEFAULT false,
  listing_type VARCHAR(20) NOT NULL,
  
  -- Rental specific
  monthly_rent INTEGER,
  deposit INTEGER,
  lease_duration INTEGER,
  
  -- Sale specific
  sale_price INTEGER,
  built_up_area INTEGER
);
