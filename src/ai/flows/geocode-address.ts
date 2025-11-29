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

export const GetGeocodeInputSchema = z.object({
  address: z.string().describe('The street address to geocode.'),
});
export type GetGeocodeInput = z.infer<typeof GetGeocodeInputSchema>;

export const GetGeocodeOutputSchema = z.object({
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
    description: 'Gets the latitude and longitude for a given address using the Google Maps Geocoding API.',
    inputSchema: GetGeocodeInputSchema,
    outputSchema: GetGeocodeOutputSchema,
  },
  async ({ address }) => {
    const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!googleMapsApiKey) {
      throw new Error('GOOGLE_MAPS_API_KEY is not set in environment variables.');
    }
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
      } else {
        throw new Error(`Geocoding API error: ${data.error_message || data.status}`);
      }
    } catch (error: any) {
      console.error('Error in getGeocodeTool:', error);
      throw new Error(`Failed to geocode address: ${error.message}`);
    }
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
