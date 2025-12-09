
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
    throw new Error("Failed to geocode address");
  }
}
