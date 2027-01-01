import enCopy from "../../public/copy/en.json";

export type CopyData = typeof enCopy;
export const COPY: CopyData = enCopy;

export type SegmentId =
  | "page"
  | "break"
  | "office"
  | "toTable"
  | "table"
  | "toAbout"
  | "about"
  | "toPeople"
  | "people"
  | "toDifferent"
  | "different"
  | "faves"
  | "toPro"
  | "pro"
  | "projects"
  | "exit"
  | "building"
  | "rise"
  | "zoomout"
  | "earth"
  | "loop";

export interface SegmentDef {
  id: SegmentId;
  len: number;
}

export const SEGMENTS: SegmentDef[] = [
  { id: "page", len: 0 },
  { id: "break", len: 2.6 },
  { id: "office", len: 1.0 },
  { id: "toTable", len: 0.9 },
  { id: "table", len: 0.8 },
  { id: "toAbout", len: 1.2 },
  { id: "about", len: 1.8 },
  { id: "toPeople", len: 0.9 },
  { id: "people", len: 1.4 },
  { id: "toDifferent", len: 0.9 },
  { id: "different", len: 1.3 },
  { id: "faves", len: 2.0 },
  { id: "toPro", len: 0.9 },
  { id: "pro", len: 1.3 },
  { id: "projects", len: 1.8 },
  { id: "exit", len: 1.7 },
  { id: "building", len: 1.6 },
  { id: "rise", len: 1.8 },
  { id: "zoomout", len: 3.0 },
  { id: "earth", len: 2.268 },
  { id: "loop", len: 2.6 },
];

export const SEGMENT_INDEX: Record<SegmentId, number> = Object.fromEntries(
  SEGMENTS.map((s, i) => [s.id, i])
) as Record<SegmentId, number>;

export interface RouteSpot {
  slug: string | null;
  seg: SegmentId;
  at: number;
  title: string;
}

export const ROUTE_SPOTS: RouteSpot[] = [
  { slug: null, seg: "page", at: 0, title: COPY.titles.home },
  { slug: "about", seg: "about", at: 0.4, title: COPY.titles.about },
  { slug: "philosophy", seg: "people", at: 0.4, title: COPY.titles.philosophy },
  { slug: "team", seg: "faves", at: 0.15, title: COPY.titles.team },
  { slug: "projects", seg: "projects", at: 0.15, title: COPY.titles.projects },
  { slug: "contact", seg: "building", at: 0.4, title: COPY.titles.contact },
  { slug: "tamil-nadu", seg: "zoomout", at: 0.69, title: COPY.titles["tamil-nadu"] },
  { slug: "lets-talk", seg: "earth", at: 0.74, title: COPY.titles["lets-talk"] },
];

export interface ComputedSegment {
  id: SegmentId;
  start: number;
  end: number;
}

export function computeSegments(pageHeight: number, unitPx: number): ComputedSegment[] {
  let cursor = 0;
  return SEGMENTS.map((seg) => {
    const dur =
      seg.id === "page"
        ? Math.max(1, pageHeight)
        : Math.max(60, seg.len * unitPx);
    const out: ComputedSegment = { id: seg.id, start: cursor, end: cursor + dur };
    cursor += dur;
    return out;
  });
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function locateSegment(
  scrollY: number,
  segs: ComputedSegment[]
): { id: SegmentId; index: number; t: number } {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (scrollY < s.end || i === segs.length - 1) {
      return {
        id: s.id,
        index: i,
        t: clamp((scrollY - s.start) / Math.max(1, s.end - s.start), 0, 1),
      };
    }
  }
  return { id: "page", index: 0, t: 0 };
}

export function latLonToVec3(lat: number, lng: number, radius = 10): [number, number, number] {
  const r = Math.PI / 180;
  const phi = (90 - lat) * r;
  const theta = (lng + 180) * r;
  return [
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  ];
}
