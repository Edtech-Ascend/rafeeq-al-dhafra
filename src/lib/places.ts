// Place kinds that sell things (can receive orders).
export const SELLING_KINDS = ["shop", "stall", "kitchen", "farm"] as const;

export function directions(lat: number, lng: number) {
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    apple: `https://maps.apple.com/?daddr=${lat},${lng}`,
  };
}
