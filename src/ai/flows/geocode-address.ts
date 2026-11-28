'use server';
/**
 * @fileOverview Resilient Geocoding flow to convert an address into latitude and longitude.
 * Supports multi-tier progressive relaxation:
 * 1. Google Maps (if API key configured)
 * 2. Full OpenStreetMap Nominatim search
 * 3. 6-digit Indian Postal PIN code extraction & search
 * 4. Substring relaxation (stripping door numbers, flat numbers, street names)
 * 5. Regional town/city dictionary matching
 * 6. Regional fallback coordinates so property listing never fails
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const GetGeocodeInputSchema = z.object({
  address: z.string().describe('The street address to geocode.'),
});
export type GetGeocodeInput = z.infer<typeof GetGeocodeInputSchema>;

const GetGeocodeOutputSchema = z.object({
  latitude: z.number().describe('The latitude of the address.'),
  longitude: z.number().describe('The longitude of the address.'),
});
export type GetGeocodeOutput = z.infer<typeof GetGeocodeOutputSchema>;

// Known major regional towns and cities in Andhra Pradesh / Telangana
const KNOWN_REGIONAL_CITIES: Record<string, { lat: number; lng: number }> = {
  bhimavaram: { lat: 16.5449, lng: 81.5212 },
  undi: { lat: 16.5866, lng: 81.4608 },
  gopalapuram: { lat: 17.1084, lng: 81.5422 },
  vijayawada: { lat: 16.5062, lng: 80.6480 },
  rajahmundry: { lat: 17.0005, lng: 81.8040 },
  rajamahendravaram: { lat: 17.0005, lng: 81.8040 },
  kakinada: { lat: 16.9891, lng: 82.2475 },
  eluru: { lat: 16.7107, lng: 81.0952 },
  guntur: { lat: 16.3067, lng: 80.4365 },
  visakhapatnam: { lat: 17.6868, lng: 83.2185 },
  vizag: { lat: 17.6868, lng: 83.2185 },
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  samalkot: { lat: 17.0494, lng: 82.1691 },
  palakollu: { lat: 16.5273, lng: 81.7335 },
  tanuku: { lat: 16.7565, lng: 81.6811 },
  tadepalligudem: { lat: 16.8145, lng: 81.5266 },
  narasapuram: { lat: 16.4385, lng: 81.6965 },
  narsapur: { lat: 16.4385, lng: 81.6965 },
  nuzvid: { lat: 16.7906, lng: 80.8524 },
  agiripalle: { lat: 16.6690, lng: 80.7305 },
};

async function fetchNominatim(query: string, isPincode = false): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const url = isPincode
      ? `https://nominatim.openstreetmap.org/search?format=json&postalcode=${encodeURIComponent(query)}&countrycodes=in&limit=1&accept-language=en`
      : `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&countrycodes=in&format=json&limit=1&accept-language=en`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'HousesHub-PropertyPortal/1.0',
      },
    });

    if (!response.ok) return null;
    const data = await response.json();
    if (data && data.length > 0 && data[0].lat && data[0].lon) {
      return {
        latitude: parseFloat(data[0].lat),
        longitude: parseFloat(data[0].lon),
      };
    }
  } catch (err) {
    console.warn(`Nominatim geocode query "${query}" failed:`, err);
  }
  return null;
}

export async function getGeocode(input: GetGeocodeInput): Promise<GetGeocodeOutput> {
  return getGeocodeFlow(input);
}

const getGeocodeTool = ai.defineTool(
  {
    name: 'getGeocodeTool',
    description: 'Gets the latitude and longitude for a given address using progressive relaxation.',
    inputSchema: GetGeocodeInputSchema,
    outputSchema: GetGeocodeOutputSchema,
  },
  async ({ address }) => {
    const rawAddress = address?.trim() || '';
    if (!rawAddress) {
      return { latitude: 16.5449, longitude: 81.5212 };
    }

    // 1. Regional Town/City Dictionary Matching (Instant & verified Andhra Pradesh coordinates)
    const lower = rawAddress.toLowerCase();
    for (const [cityName, coords] of Object.entries(KNOWN_REGIONAL_CITIES)) {
      if (lower.includes(cityName)) {
        return { latitude: coords.lat, longitude: coords.lng };
      }
    }

    // 2. Google Maps API (if key is configured)
    const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (googleMapsApiKey) {
      try {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
          rawAddress
        )}&key=${googleMapsApiKey}`;
        const response = await fetch(url);
        const data = await response.json();
        if (data.status === 'OK' && data.results?.[0]?.geometry?.location) {
          const loc = data.results[0].geometry.location;
          return { latitude: loc.lat, longitude: loc.lng };
        }
      } catch (error) {
        console.warn('Google Maps Geocoding failed, trying fallback:', error);
      }
    }

    // 3. Full Nominatim Search (strictly inside India via countrycodes=in)
    const fullResult = await fetchNominatim(rawAddress);
    if (fullResult) return fullResult;

    // 3. Tertiary Attempt: Extract 6-digit Indian PIN Code
    const pincodeMatch = rawAddress.match(/\b\d{6}\b/);
    if (pincodeMatch) {
      const pinResult = await fetchNominatim(pincodeMatch[0], true);
      if (pinResult) return pinResult;
    }

    // 4. Quaternary Attempt: Progressive Address Cleaning
    // Remove typical apartment / door / flat prefixes that cause OSM to fail
    const cleaned = rawAddress
      .replace(/^(flat|plot|door|d\.no|h\.no|house|unit|room|no\.?|#)\s*[\w\d\-\/]+/gi, '')
      .replace(/near\s+[^,]+/gi, '')
      .replace(/opp\w*\.?\s+[^,]+/gi, '')
      .trim();

    if (cleaned && cleaned !== rawAddress) {
      const cleanedResult = await fetchNominatim(cleaned);
      if (cleanedResult) return cleanedResult;
    }

    // Try parts from right-to-left (e.g. "Bhimavaram, Andhra Pradesh" or "Undi")
    const parts = rawAddress.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) {
      // Try last 2 parts (e.g. City, State)
      const lastTwo = parts.slice(-2).join(', ');
      const lastTwoResult = await fetchNominatim(lastTwo);
      if (lastTwoResult) return lastTwoResult;

      // Try city/town part
      for (let i = parts.length - 1; i >= 0; i--) {
        const seg = parts[i];
        if (seg.length > 2 && !/^\d+$/.test(seg)) {
          const segResult = await fetchNominatim(seg);
          if (segResult) return segResult;
        }
      }
    }

    // 5. Final Safe Fallback: Return central regional coordinates (Bhimavaram / West Godavari)
    // Never crash or prevent property listing!
    console.warn(`Could not geocode "${rawAddress}", using regional fallback coordinates.`);
    return { latitude: 16.5449, longitude: 81.5212 };
  }
);

const getGeocodeFlow = ai.defineFlow(
  {
    name: 'getGeocodeFlow',
    inputSchema: GetGeocodeInputSchema,
    outputSchema: GetGeocodeOutputSchema,
  },
  async (input) => {
    return await getGeocodeTool(input);
  }
);
