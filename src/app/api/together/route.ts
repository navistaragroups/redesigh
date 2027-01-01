import { NextResponse } from "next/server";

const LIGHTS = [
  { lat: 11.0168, lng: 76.9558, ts: Date.now() }, // Coimbatore, Tamil Nadu, India
  { lat: 13.0827, lng: 80.2707, ts: Date.now() }, // Chennai, Tamil Nadu, India
  { lat: 12.9716, lng: 77.5946, ts: Date.now() }, // Bengaluru, India
];

export async function GET() {
  const cutoff = Date.now() - 15 * 60_000;
  const active = LIGHTS.filter((p) => p.ts >= cutoff || p.lat === 11.0168);
  return NextResponse.json(active.slice(-40));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      lat?: number;
      lng?: number;
    };
    const lat = typeof body.lat === "number" ? body.lat : 11.0168;
    const lng = typeof body.lng === "number" ? body.lng : 76.9558;
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      LIGHTS.push({ lat, lng, ts: Date.now() });
      if (LIGHTS.length > 60) LIGHTS.splice(0, LIGHTS.length - 60);
    }
  } catch {
    // ignore
  }
  return NextResponse.json({ ok: true });
}
