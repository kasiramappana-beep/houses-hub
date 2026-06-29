'use server';
/**
 * @fileOverview Geocoding flow to convert an address into latitude and longitude.
 *
 * - getGeocode - Converts a string address into geographic coordinates.
 * - GetGeocodeInput - Input schema for the geocoding flow.
 * - GetGeocodeOutput - Output schema for the geocoding flow.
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

export async function getGeocode(input: GetGeocodeInput): Promise<GetGeocodeOutput> {
  return getGeocodeFlow(input);
}

const getGeocodeTool = ai.defineTool(
  {
    name: 'getGeocodeTool',
    description: 'Gets the latitude and longitude for a given address using Google Maps or OpenStreetMap fallback.',
    inputSchema: GetGeocodeInputSchema,
    outputSchema: GetGeocodeOutputSchema,
  },
  async ({ address }) => {
    const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
    
    // 1. Primary Attempt: Google Maps API (if key is provided)
    if (googleMapsApiKey) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        address
      )}&key=${googleMapsApiKey}`;

      try {
        const response = await fetch(url);
        const data = await response.json();
        if (data.status === 'OK') {
          const location = data.results[0].geometry.location;
          return {
            latitude: location.lat,
            longitude: location.lng,
          };
        }
      } catch (error) {
        console.warn('Google Maps Geocoding failed, trying fallback:', error);
      }
    }

    // 2. Secondary Attempt: OpenStreetMap Nominatim (Free & Robust)
    // We add a identifying header as per Nominatim usage policy
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&accept-language=en&email=contact@househub.in`;
    
    try {
      const response = await fetch(nominatimUrl, {
        headers: {
          'User-Agent': 'HousesHub-PropertyPortal/1.0',
        },
      });
      
      if (!response.ok) throw new Error(`HTTP Error ${response.status}`);
      
      const data = await response.json();
      
      if (data && data.length > 0) {
        return {
          latitude: parseFloat(data[0].lat),
          longitude: parseFloat(data[0].lon),
        };
      }
    } catch (error) {
      console.error('Nominatim Geocoding failed:', error);
    }

    // 3. Final Fallback: If both fail, throw a descriptive error
    throw new Error('Location coordinates could not be found. Please enter a more specific town or city name.');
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
