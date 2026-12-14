/**
 * Static mirror of supabase/seed.sql for THE AURELIA GRAND.
 * Used by the public marketing explorer and as the offline fallback when Supabase isn't configured.
 * Signed-in screens read the same shapes from the database (GET /api/hotel/map, Phase 4).
 */

export type AmenityKind =
  | "lobby" | "reception" | "restaurant" | "bar" | "pool" | "spa" | "fitness" | "conference" | "concierge" | "service";

export type MapAmenity = {
  slug: string; name: string; kind: AmenityKind; description: string; hours: string;
  x: number; y: number; w: number; h: number; guestVisible: boolean;
};
export type MapRoom = { number: string; type: string; x: number; y: number; status: "available" | "occupied" | "cleaning" | "out_of_order" };
export type MapFloor = { level: number; code: string; name: string; tagline: string; rooms: MapRoom[]; amenities: MapAmenity[] };
export type MapRequest = {
  ref: string; room?: string; amenity?: string; level: number; title: string;
  department: string; priority: "low" | "normal" | "high" | "urgent"; status: string; id: string;
};

// Floor grid is 10 × 4 cells.
export const GRID = { cols: 10, rows: 4 } as const;

function roomsFor(level: number): MapRoom[] {
  const count = level === 6 ? 8 : 20;
  const perRow = level === 6 ? 4 : 10;
  const type = level === 4 ? "Deluxe King" : level === 5 ? "Premier City View" : "Aurelia Suite";
  return Array.from({ length: count }, (_, k) => {
    const i = k + 1;
    const col = (i - 1) % perRow;
    const row = Math.floor((i - 1) / perRow);
    return {
      number: `${level}${String(i).padStart(2, "0")}`,
      type,
      // suites are 2.5 cells wide; standard rooms 1 cell; rows 0 and 3 (corridor in the middle)
      x: level === 6 ? col * 2.5 : col,
      y: row === 0 ? 0 : 3,
      status: i % 7 === 0 ? "cleaning" : i % 3 === 0 ? "available" : "occupied",
    };
  });
}

const A = (slug: string, name: string, kind: AmenityKind, description: string, hours: string,
           x: number, y: number, w: number, h: number, guestVisible = true): MapAmenity =>
  ({ slug, name, kind, description, hours, x, y, w, h, guestVisible });

export const AURELIA = {
  name: "The Aurelia Grand",
  floors: [
    { level: 0, code: "G", name: "Lobby & Arrival", tagline: "Arrive under a canopy of light.", rooms: [], amenities: [
      A("lobby", "Grand Lobby", "lobby", "Double-height marble lobby with live piano in the evenings.", "Open 24 hours", 2, 0, 6, 3),
      A("reception", "Reception", "reception", "Check-in, check-out and guest services.", "Open 24 hours", 0, 0, 2, 2),
      A("concierge-desk", "Concierge", "concierge", "Reservations, transport and local experiences.", "07:00 – 23:00", 8, 0, 2, 2),
      A("service-core", "Service Core", "service", "Back-of-house: laundry, engineering, stores.", "Staff only", 0, 3, 3, 1, false),
    ]},
    { level: 1, code: "1", name: "Dining", tagline: "Saffron mornings, Meridian nights.", rooms: [], amenities: [
      A("saffron-room", "The Saffron Room", "restaurant", "All-day dining. Breakfast buffet and à la carte.", "06:30–10:30 · 12:00–15:00 · 19:00–23:00", 0, 0, 5, 3),
      A("meridian-bar", "Meridian Bar", "bar", "Cocktails and small plates.", "17:00 – 01:00", 6, 0, 4, 3),
    ]},
    { level: 2, code: "2", name: "Spa & Fitness", tagline: "Stillness, two floors above the street.", rooms: [], amenities: [
      A("solenne-spa", "Solenne Spa", "spa", "Six treatment rooms, steam and sauna.", "09:00 – 21:00", 0, 0, 6, 4),
      A("fitness", "Fitness Studio", "fitness", "Cardio, free weights, yoga room.", "Open 24 hours", 6, 0, 4, 4),
    ]},
    { level: 3, code: "3", name: "Conference", tagline: "Rooms for decisions.", rooms: [], amenities: [
      A("atrium-hall", "Atrium Hall", "conference", "Up to 220 theatre-style.", "Weekdays 08:00 – 20:00", 0, 0, 6, 4),
      A("board-room", "Board Room", "conference", "14-seat boardroom with video conferencing.", "Weekdays 08:00 – 20:00", 6, 0, 4, 2),
    ]},
    { level: 4, code: "4", name: "Deluxe Rooms", tagline: "Twenty rooms over the old harbour.", rooms: roomsFor(4), amenities: [] },
    { level: 5, code: "5", name: "Premier Rooms", tagline: "City views, floor to ceiling.", rooms: roomsFor(5), amenities: [] },
    { level: 6, code: "6", name: "Aurelia Suites", tagline: "Eight suites. One horizon.", rooms: roomsFor(6), amenities: [] },
    { level: 7, code: "R", name: "Sky Pool", tagline: "Swim above the skyline.", rooms: [], amenities: [
      A("sky-pool", "Sky Pool", "pool", "Heated rooftop infinity pool. Towels provided. Guests 16+ after 19:00.", "06:00 – 22:00", 1, 0, 7, 3),
      A("sky-deck", "Sky Deck", "bar", "Loungers and a small bar by the pool.", "10:00 – 22:00", 8, 0, 2, 4),
    ]},
  ] satisfies MapFloor[],
};

export const PRIORITY_COLOR: Record<MapRequest["priority"], string> = {
  urgent: "#c2412c", high: "#c98a1d", normal: "#3a6d9e", low: "#6b8f74",
};
