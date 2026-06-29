'use server';

/**
 * @fileOverview A commute time estimation AI agent.
 *
 * - calculateCommuteTime - A function that calculates the commute time between two locations.
 * - CalculateCommuteTimeInput - The input type for the calculateCommuteTime function.
 * - CalculateCommuteTimeOutput - The return type for the calculateCommuteTime function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CalculateCommuteTimeInputSchema = z.object({
  propertyGeoPoint: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
    })
    .describe('The latitude and longitude of the property.'),
  userDestination: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
    })
    .describe('The latitude and longitude of the user destination.'),
});
export type CalculateCommuteTimeInput = z.infer<typeof CalculateCommuteTimeInputSchema>;

const CalculateCommuteTimeOutputSchema = z.object({
  travelTime: z
    .string()
    .describe('The estimated travel time between the property and the destination.'),
});
export type CalculateCommuteTimeOutput = z.infer<typeof CalculateCommuteTimeOutputSchema>;

export async function calculateCommuteTime(
  input: CalculateCommuteTimeInput
): Promise<CalculateCommuteTimeOutput> {
  return calculateCommuteTimeFlow(input);
}

const calculateCommuteTimeTool = ai.defineTool({
  name: 'calculateCommuteTime',
  description: 'Calculates the commute time between two geo points.',
  inputSchema: z.object({
    propertyGeoPoint: z
      .object({
        latitude: z.number(),
        longitude: z.number(),
      })
      .describe('The latitude and longitude of the property.'),
    userDestination: z
      .object({
        latitude: z.number(),
        longitude: z.number(),
      })
      .describe('The latitude and longitude of the user destination.'),
  }),
  outputSchema: z.string(),
},
async (input) => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!googleMapsApiKey) {
    return "Commute calculation requires an active Google Maps API Key. Please contact support.";
  }

  const origins = `${input.propertyGeoPoint.latitude},${input.propertyGeoPoint.longitude}`;
  const destinations = `${input.userDestination.latitude},${input.userDestination.longitude}`;
  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origins}&destinations=${destinations}&key=${googleMapsApiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.rows[0].elements[0].status === 'OK') {
      const duration = data.rows[0].elements[0].duration.text;
      return duration;
    } else {
      return "Estimation unavailable for this route.";
    }
  } catch (error: any) {
    console.error('Error calculating commute time:', error);
    return "Calculating...";
  }
});

const prompt = ai.definePrompt({
  name: 'calculateCommuteTimePrompt',
  input: {schema: CalculateCommuteTimeInputSchema},
  output: {schema: CalculateCommuteTimeOutputSchema},
  tools: [calculateCommuteTimeTool],
  prompt: `You are a travel assistant. Calculate the commute time between a property and a user destination.

  Property Location: {{propertyGeoPoint}}
  User Destination: {{userDestination}}

  Use the calculateCommuteTime tool to get the travel time.
  Return the travel time in the following format:
  {"travelTime": "[travel time]"}
  `,
});

const calculateCommuteTimeFlow = ai.defineFlow(
  {
    name: 'calculateCommuteTimeFlow',
    inputSchema: CalculateCommuteTimeInputSchema,
    outputSchema: CalculateCommuteTimeOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
