import { NextRequest, NextResponse } from 'next/server';

interface LocationResult {
  place_id: number | string;
  display_name: string;
  name: string;
  lat: string;
  lon: string;
}

const AP_KNOWN_LOCATIONS: LocationResult[] = [
  { place_id: 'ap-1', display_name: 'Bhimavaram, West Godavari, Andhra Pradesh, 534201, India', name: 'Bhimavaram', lat: '16.5449', lon: '81.5212' },
  { place_id: 'ap-2', display_name: 'Undi, West Godavari, Andhra Pradesh, 534199, India', name: 'Undi', lat: '16.5866', lon: '81.4608' },
  { place_id: 'ap-3', display_name: 'Gopalapuram, East Godavari, Andhra Pradesh, 534316, India', name: 'Gopalapuram', lat: '17.1084', lon: '81.5422' },
  { place_id: 'ap-4', display_name: 'Vijayawada, NTR District, Andhra Pradesh, 520001, India', name: 'Vijayawada', lat: '16.5062', lon: '80.6480' },
  { place_id: 'ap-5', display_name: 'Rajahmundry, East Godavari, Andhra Pradesh, 533101, India', name: 'Rajahmundry', lat: '17.0005', lon: '81.8040' },
  { place_id: 'ap-6', display_name: 'Kakinada, Kakinada District, Andhra Pradesh, 533001, India', name: 'Kakinada', lat: '16.9891', lon: '82.2475' },
  { place_id: 'ap-7', display_name: 'Eluru, Eluru District, Andhra Pradesh, 534001, India', name: 'Eluru', lat: '16.7107', lon: '81.0952' },
  { place_id: 'ap-8', display_name: 'Visakhapatnam, Visakhapatnam District, Andhra Pradesh, 530001, India', name: 'Visakhapatnam', lat: '17.6868', lon: '83.2185' },
  { place_id: 'ap-9', display_name: 'Tanuku, West Godavari, Andhra Pradesh, 534211, India', name: 'Tanuku', lat: '16.7565', lon: '81.6811' },
  { place_id: 'ap-10', display_name: 'Palakollu, West Godavari, Andhra Pradesh, 534260, India', name: 'Palakollu', lat: '16.5200', lon: '81.7300' },
  { place_id: 'ap-11', display_name: 'Tadepalligudem, West Godavari, Andhra Pradesh, 534101, India', name: 'Tadepalligudem', lat: '16.8144', lon: '81.5268' },
  { place_id: 'ap-12', display_name: 'Narsapur, West Godavari, Andhra Pradesh, 534275, India', name: 'Narsapur', lat: '16.4357', lon: '81.6983' },
  { place_id: 'ap-13', display_name: 'Peddapuram, Kakinada District, Andhra Pradesh, 533437, India', name: 'Peddapuram', lat: '17.0767', lon: '82.1390' },
  { place_id: 'ap-14', display_name: 'Samalkot, Kakinada District, Andhra Pradesh, 533440, India', name: 'Samalkot', lat: '17.0531', lon: '82.1695' },
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim() || '';
  const postalcode = searchParams.get('postalcode')?.trim() || '';

  const queryTerm = postalcode || q;
  if (!queryTerm) {
    return NextResponse.json({ success: true, results: [] });
  }

  try {
    const isPincode = /^\d{6}$/.test(queryTerm);
    const nominatimUrl = isPincode
      ? `https://nominatim.openstreetmap.org/search?format=json&postalcode=${encodeURIComponent(queryTerm)}&countrycodes=in&limit=6&addressdetails=1`
      : `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(queryTerm)}&countrycodes=in&limit=6&addressdetails=1`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'HousesHub-LocationSearch/1.0 (houses-hub-ap-portal@example.com)',
        'Accept': 'application/json',
      },
      signal: controller.signal,
      cache: 'no-store',
    });

    clearTimeout(timeout);

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const formatted: LocationResult[] = data.map((item: any) => ({
          place_id: item.place_id || String(Math.random()),
          display_name: item.display_name,
          name: item.name || item.display_name?.split(',')[0]?.trim() || queryTerm,
          lat: String(item.lat),
          lon: String(item.lon),
        }));
        return NextResponse.json({ success: true, results: formatted });
      }
    }
  } catch (err) {
    console.warn('Nominatim search failed, falling back to local dataset:', err);
  }

  // Fallback to local Andhra Pradesh database matching
  const lower = queryTerm.toLowerCase();
  const matched = AP_KNOWN_LOCATIONS.filter((loc) =>
    loc.display_name.toLowerCase().includes(lower) ||
    loc.name.toLowerCase().includes(lower)
  );

  return NextResponse.json({ success: true, results: matched.slice(0, 5) });
}
