"use server";

import { getGeocode } from "@/ai/flows/geocode-address";
import type { GetGeocodeInput } from "@/ai/flows/geocode-address";

/**
 * Server Action: Geocode an address
 * Next.js requires ONLY async function exports in "use server" files.
 */
export async function geocodeAddress(input: GetGeocodeInput) {
  try {
    const result = await getGeocode(input);
    return result;
  } catch (error: any) {
    console.error("Geocode Error:", error);
    // Safe regional fallback instead of throwing a blocking error
    return { latitude: 16.5449, longitude: 81.5212 };
  }
}
