'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { calculateCommuteTime } from '@/ai/flows/calculate-commute-time';
import type { GeoPoint } from '@/lib/types';
import { Clock, Loader, Car } from 'lucide-react';

type CommuteCalculatorProps = {
  propertyGeoPoint: GeoPoint;
};

export function CommuteCalculator({ propertyGeoPoint }: CommuteCalculatorProps) {
  const [destination, setDestination] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [commuteTime, setCommuteTime] = useState<string | null>(null);
  const { toast } = useToast();

  // This is a mock function to get lat/lng from a string address.
  // In a real app, this would use a geocoding API.
  const getGeoPointForDestination = async (address: string): Promise<GeoPoint> => {
    // Mock coordinates for "1600 Amphitheatre Parkway, Mountain View, CA"
    console.log(`Geocoding destination: "${address}"`);
    return { latitude: 37.422, longitude: -122.084 };
  };

  const handleCalculate = async () => {
    if (!destination) {
      toast({
        title: 'Error',
        description: 'Please enter a destination.',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    setCommuteTime(null);
    try {
      const userDestination = await getGeoPointForDestination(destination);
      const result = await calculateCommuteTime({
        propertyGeoPoint,
        userDestination,
      });
      setCommuteTime(result.travelTime);
    } catch (error) {
      console.error(error);
      toast({
        title: 'Calculation Failed',
        description: 'Could not calculate commute time. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-headline">
          <Car size={24} />
          Commute Time Calculator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="destination">Your Destination</Label>
          <Input
            id="destination"
            placeholder="e.g., your office address"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            disabled={isLoading}
          />
        </div>
        <Button onClick={handleCalculate} disabled={isLoading} className="w-full">
          {isLoading ? (
            <>
              <Loader className="mr-2 h-4 w-4 animate-spin" />
              Calculating...
            </>
          ) : (
            'Calculate'
          )}
        </Button>
        {commuteTime && (
          <div className="flex items-center justify-center rounded-lg bg-muted p-4 text-center">
            <Clock className="mr-3 h-6 w-6 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Estimated Commute Time</p>
              <p className="text-lg font-bold">{commuteTime}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
