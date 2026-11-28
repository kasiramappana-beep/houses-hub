import { NextResponse } from 'next/server';

export interface ApPostOffice {
  name: string;
  branchType: string;
  block: string;
  district: string;
  state: string;
  pincode: string;
}

interface LookupCacheEntry {
  data: unknown;
  expiresAt: number;
}

const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes
const lookupCache = new Map<string, LookupCacheEntry>();

function getCached(key: string) {
  const entry = lookupCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    lookupCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: unknown) {
  if (lookupCache.size >= 200) {
    const firstKey = lookupCache.keys().next().value;
    if (firstKey) lookupCache.delete(firstKey);
  }
  lookupCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function geocodeWithNominatim(
  village: string,
  district: string,
  pincode: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const queries = [
    [village, district, 'Andhra Pradesh', pincode, 'India'].filter(Boolean).join(', '),
    [village, district, 'Andhra Pradesh', 'India'].filter(Boolean).join(', '),
    pincode ? `${pincode}, Andhra Pradesh, India` : '',
    district ? `${district}, Andhra Pradesh, India` : '',
  ].filter(Boolean);

  for (const queryStr of queries) {
    const cacheKey = `nom:${queryStr.toLowerCase()}`;
    const cached = getCached(cacheKey) as { lat: number; lng: number; displayName: string } | null;
    if (cached) return cached;

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
        queryStr
      )}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'HousesHub-AP-Pincode-Search/1.0 (https://houses-hub.vercel.app)',
          Accept: 'application/json',
        },
        next: { revalidate: 86400 },
      });

      if (!res.ok) continue;
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          const resolved = {
            lat,
            lng,
            displayName: results[0].display_name || queryStr,
          };
          setCached(cacheKey, resolved);
          return resolved;
        }
      }
    } catch (err) {
      console.warn('Nominatim query failed for:', queryStr, err);
    }
  }

  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  // Step B only: geocode a specific village/post office selected from the multi-village list
  if (action === 'geocode') {
    const village = (searchParams.get('village') || '').trim();
    const district = (searchParams.get('district') || '').trim();
    const pincode = (searchParams.get('pincode') || '').trim();

    if (!village && !pincode) {
      return NextResponse.json(
        { error: 'Village or PIN code is required for geocoding.' },
        { status: 400 }
      );
    }

    const coords = await geocodeWithNominatim(village, district, pincode);
    if (!coords) {
      return NextResponse.json(
        { error: 'Could not locate coordinates on map for this village.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      coords: { lat: coords.lat, lng: coords.lng },
      displayName: coords.displayName,
    });
  }

  const rawQuery = (searchParams.get('q') || '').trim();
  if (!rawQuery) {
    return NextResponse.json(
      { error: 'Please enter a 6-digit Andhra Pradesh PIN code or village name.' },
      { status: 400 }
    );
  }

  const isDigitsOnly = /^\d+$/.test(rawQuery);
  const isValidPincode = /^\d{6}$/.test(rawQuery);

  if (isDigitsOnly && !isValidPincode) {
    return NextResponse.json(
      { error: 'Please enter a valid 6-digit Indian PIN code (e.g., 520001).' },
      { status: 400 }
    );
  }

  if (!isValidPincode && rawQuery.length < 2) {
    return NextResponse.json(
      { error: 'Please enter at least 2 characters to search a village or place.' },
      { status: 400 }
    );
  }

  const fullCacheKey = `full:${rawQuery.toLowerCase()}`;
  const cachedFull = getCached(fullCacheKey);
  if (cachedFull) {
    return NextResponse.json(cachedFull);
  }

  try {
    // Step A: Fetch official village/post office details from India Post API
    const postalEndpoint = isValidPincode
      ? `https://api.postalpincode.in/pincode/${rawQuery}`
      : `https://api.postalpincode.in/postoffice/${encodeURIComponent(rawQuery)}`;

    const postalRes = await fetch(postalEndpoint, {
      headers: {
        'User-Agent': 'HousesHub-AP-Pincode-Search/1.0',
        Accept: 'application/json',
      },
    });

    let apOffices: ApPostOffice[] = [];
    let nonApState: string | null = null;

    if (postalRes.ok) {
      const postalJson = await postalRes.json();
      const firstEntry = Array.isArray(postalJson) ? postalJson[0] : null;
      if (firstEntry?.Status === 'Success' && Array.isArray(firstEntry.PostOffice)) {
        const rawOffices = firstEntry.PostOffice as Array<Record<string, string>>;
        const filteredAp = rawOffices.filter(
          (po) => (po.State || '').trim().toLowerCase() === 'andhra pradesh'
        );

        if (filteredAp.length === 0 && rawOffices.length > 0) {
          nonApState = rawOffices[0].State || 'another state';
        } else {
          apOffices = filteredAp.map((po) => ({
            name: po.Name || '',
            branchType: po.BranchType || '',
            block: po.Block && po.Block !== 'NA' ? po.Block : '',
            district: po.District || '',
            state: po.State || 'Andhra Pradesh',
            pincode: po.Pincode || (isValidPincode ? rawQuery : ''),
          }));
        }
      }
    }

    if (isValidPincode && nonApState) {
      return NextResponse.json(
        {
          error: `PIN code ${rawQuery} belongs to ${nonApState}. Only Andhra Pradesh PIN codes are supported.`,
        },
        { status: 400 }
      );
    }

    // Prioritize Head / Sub Post Office first for cleaner default selection
    apOffices.sort((a, b) => {
      const rank = (bt: string) =>
        bt.includes('Head') ? 0 : bt.includes('Sub') ? 1 : 2;
      return rank(a.branchType) - rank(b.branchType);
    });

    // Deduplicate identical post office + pincode pairs
    const seen = new Set<string>();
    apOffices = apOffices.filter((po) => {
      const key = `${po.name.toLowerCase()}|${po.pincode}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // If village name search had no India Post match in AP, fallback directly to Nominatim within AP
    if (apOffices.length === 0 && !isValidPincode) {
      const fallbackCoords = await geocodeWithNominatim(rawQuery, '', '');
      if (fallbackCoords) {
        const syntheticOffice: ApPostOffice = {
          name: rawQuery,
          branchType: 'Locality',
          block: '',
          district: 'Andhra Pradesh',
          state: 'Andhra Pradesh',
          pincode: '',
        };
        const payload = {
          postOffices: [syntheticOffice],
          selected: syntheticOffice,
          coords: { lat: fallbackCoords.lat, lng: fallbackCoords.lng },
          displayName: fallbackCoords.displayName,
        };
        setCached(fullCacheKey, payload);
        return NextResponse.json(payload);
      }

      return NextResponse.json(
        { error: `No village or place found in Andhra Pradesh matching "${rawQuery}".` },
        { status: 404 }
      );
    }

    if (apOffices.length === 0) {
      return NextResponse.json(
        { error: `No Andhra Pradesh post office found for PIN code ${rawQuery}.` },
        { status: 404 }
      );
    }

    const selected = apOffices[0];
    const coords = await geocodeWithNominatim(
      selected.name,
      selected.district,
      selected.pincode
    );

    if (!coords) {
      return NextResponse.json(
        {
          error: `Found ${selected.name} (${selected.district}), but map coordinates could not be resolved.`,
        },
        { status: 404 }
      );
    }

    const payload = {
      postOffices: apOffices.slice(0, 20),
      selected,
      coords: { lat: coords.lat, lng: coords.lng },
      displayName: coords.displayName,
    };
    setCached(fullCacheKey, payload);
    return NextResponse.json(payload);
  } catch (err) {
    console.error('AP Pincode lookup error:', err);
    return NextResponse.json(
      { error: 'Unable to look up PIN code right now. Please try again.' },
      { status: 500 }
    );
  }
}
