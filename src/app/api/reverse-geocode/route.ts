import { NextRequest, NextResponse } from 'next/server';

// Known Andhra Pradesh and regional coordinates with pre-mapped metadata
const KNOWN_HUBS = [
  { name: 'Bhimavaram', area: 'Bhimavaram', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534201', lat: 16.5449, lng: 81.5212 },
  { name: 'Undi', area: 'Undi', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534199', lat: 16.5866, lng: 81.4608 },
  { name: 'Gopalapuram', area: 'Gopalapuram', district: 'East Godavari', state: 'Andhra Pradesh', pincode: '534316', lat: 17.1084, lng: 81.5422 },
  { name: 'Vijayawada', area: 'Vijayawada', district: 'NTR District', state: 'Andhra Pradesh', pincode: '520001', lat: 16.5062, lng: 80.6480 },
  { name: 'Rajahmundry', area: 'Rajahmundry', district: 'East Godavari', state: 'Andhra Pradesh', pincode: '533101', lat: 17.0005, lng: 81.8040 },
  { name: 'Kakinada', area: 'Kakinada', district: 'Kakinada', state: 'Andhra Pradesh', pincode: '533001', lat: 16.9891, lng: 82.2475 },
  { name: 'Eluru', area: 'Eluru', district: 'Eluru', state: 'Andhra Pradesh', pincode: '534001', lat: 16.7107, lng: 81.0952 },
  { name: 'Tanuku', area: 'Tanuku', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534211', lat: 16.7565, lng: 81.6811 },
  { name: 'Palakollu', area: 'Palakollu', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534260', lat: 16.5273, lng: 81.7335 },
  { name: 'Tadepalligudem', area: 'Tadepalligudem', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534101', lat: 16.8145, lng: 81.5266 },
  { name: 'Narasapuram', area: 'Narasapuram', district: 'West Godavari', state: 'Andhra Pradesh', pincode: '534275', lat: 16.4385, lng: 81.6965 },
  { name: 'Nuzvid', area: 'Nuzvid', district: 'Eluru', state: 'Andhra Pradesh', pincode: '521201', lat: 16.7906, lng: 80.8524 },
  { name: 'Agiripalle', area: 'Agiripalle', district: 'Eluru', state: 'Andhra Pradesh', pincode: '521211', lat: 16.6691, lng: 80.7305 },
  { name: 'Guntur', area: 'Guntur', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522002', lat: 16.3067, lng: 80.4365 },
  { name: 'Visakhapatnam', area: 'Visakhapatnam', district: 'Visakhapatnam', state: 'Andhra Pradesh', pincode: '530001', lat: 17.6868, lng: 83.2185 },
  { name: 'Hyderabad', area: 'Hyderabad', district: 'Hyderabad', state: 'Telangana', pincode: '500001', lat: 17.3850, lng: 78.4867 },
];

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const latStr = searchParams.get('lat');
  const lngStr = searchParams.get('lng');

  if (!latStr || !lngStr) {
    return NextResponse.json({ error: 'Missing lat or lng parameter' }, { status: 400 });
  }

  const lat = parseFloat(latStr);
  const lng = parseFloat(lngStr);

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: 'Invalid coordinate values' }, { status: 400 });
  }

  // 1. Try Nominatim with custom User-Agent from server
  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1&accept-language=en`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'HousesHub-PropertyPortal/1.0 (contact@houseshub.in)',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};

      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.village ||
        addr.hamlet ||
        addr.town ||
        addr.city ||
        addr.municipality ||
        addr.city_district ||
        '';

      const district = addr.state_district || addr.county || addr.district || '';
      const state = addr.state || '';
      const pincode = addr.postcode || data.display_name?.match(/\b\d{6}\b/)?.[0] || '';

      const parts: string[] = [];
      if (area) parts.push(area);
      if (district && !parts.some((p) => p.toLowerCase() === district.toLowerCase())) parts.push(district);
      if (state && !parts.some((p) => p.toLowerCase() === state.toLowerCase())) parts.push(state);

      const baseName = parts.length > 0 ? parts.join(', ') : area || district || 'Current Location';
      const displayName = pincode ? `${baseName} - ${pincode}` : baseName;

      return NextResponse.json({
        success: true,
        name: displayName,
        area: area || district || baseName,
        district,
        state,
        pincode,
        coords: { lat, lng },
        source: 'nominatim',
      });
    }
  } catch (err) {
    console.warn('Nominatim server geocode failed, falling back to regional hub:', err);
  }

  // 2. Fallback to closest known Andhra Pradesh regional hub
  let closestHub = KNOWN_HUBS[0];
  let minDistance = Infinity;

  for (const hub of KNOWN_HUBS) {
    const dist = getDistanceKm(lat, lng, hub.lat, hub.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closestHub = hub;
    }
  }

  const name = `${closestHub.name}, ${closestHub.district} - ${closestHub.pincode}`;
  return NextResponse.json({
    success: true,
    name,
    area: closestHub.area,
    district: closestHub.district,
    state: closestHub.state,
    pincode: closestHub.pincode,
    coords: { lat, lng },
    source: 'regional_fallback',
  });
}
