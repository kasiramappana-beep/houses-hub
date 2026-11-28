import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // Check client IP from headers
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const clientIp = forwardedFor?.split(',')[0]?.trim() || realIp || '';

  // If local / private IP, return default Andhra Pradesh hub (Bhimavaram)
  const isLocal =
    !clientIp ||
    clientIp === '127.0.0.1' ||
    clientIp === '::1' ||
    clientIp.startsWith('192.168.') ||
    clientIp.startsWith('10.');

  if (!isLocal) {
    try {
      const res = await fetch(`https://ipwho.is/${clientIp}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          const area = data.city || data.region || 'Current Area';
          const district = data.region || '';
          const name = data.postal ? `${area}, ${district} - ${data.postal}` : `${area}, ${district}`;

          return NextResponse.json({
            success: true,
            name,
            area,
            district,
            pincode: data.postal || '',
            coords: { lat: data.latitude, lng: data.longitude },
            source: 'ip',
          });
        }
      }
    } catch (e) {
      console.warn('Server IP Geolocation failed:', e);
    }
  }

  // Default regional hub (Bhimavaram / West Godavari, Andhra Pradesh)
  return NextResponse.json({
    success: true,
    name: 'Bhimavaram, West Godavari - 534201',
    area: 'Bhimavaram',
    district: 'West Godavari',
    pincode: '534201',
    coords: { lat: 16.5449, lng: 81.5212 },
    source: 'default_hub',
  });
}
