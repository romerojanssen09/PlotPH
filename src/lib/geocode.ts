export interface GeocodeResult {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export async function searchPhilippineLocation(query: string): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        q
      )}&components=country:PH&key=${encodeURIComponent(googleKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.status === "OK" && Array.isArray(data.results) && data.results.length > 0) {
          return data.results.slice(0, 5).map(
            (r: {
              place_id?: string;
              formatted_address: string;
              geometry: { location: { lat: number; lng: number } };
            }, idx: number) => ({
              id: r.place_id || `g-${idx}`,
              label: r.formatted_address,
              lat: r.geometry.location.lat,
              lng: r.geometry.location.lng,
            })
          );
        }
      }
    } catch {
      // Fall through to Mapbox geocoding fallback
    }
  }

  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  if (mapboxToken) {
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
        q
      )}.json?country=PH&limit=5&access_token=${encodeURIComponent(mapboxToken)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.features)) {
          return data.features.map(
            (f: { id: string; place_name: string; center: [number, number] }) => ({
              id: f.id,
              label: f.place_name,
              lng: f.center[0],
              lat: f.center[1],
            })
          );
        }
      }
    } catch {
      return [];
    }
  }

  return [];
}
