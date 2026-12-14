/**
 * Verified hotel facts (mirror of hotel_knowledge in supabase/seed.sql).
 * The concierge may only state hours, prices and policies that appear here.
 */
export type Fact = { id: string; title: string; body: string; tags: string[] };

export const FACTS: Fact[] = [
  { id: "checkin", title: "Check-in and check-out", tags: ["checkin", "check-in", "checkout", "check-out", "late", "early", "time", "leave"],
    body: "Check-in is from 15:00. Check-out is by 11:00. Late check-out until 14:00 can be requested and depends on availability." },
  { id: "pool", title: "Sky Pool", tags: ["pool", "swim", "swimming", "rooftop", "towel"],
    body: "The rooftop Sky Pool is open daily 06:00–22:00. Towels are provided poolside. Guests under 16 must leave by 19:00." },
  { id: "spa", title: "Solenne Spa", tags: ["spa", "massage", "treatment", "sauna", "steam"],
    body: "Solenne Spa on Level 2 is open daily 09:00–21:00. Bookings are made through the concierge or this app." },
  { id: "saffron", title: "The Saffron Room", tags: ["restaurant", "dinner", "lunch", "breakfast", "buffet", "table", "eat", "food"],
    body: "The Saffron Room (Level 1) serves breakfast 06:30–10:30, lunch 12:00–15:00 and dinner 19:00–23:00. Dinner reservations are recommended." },
  { id: "inroom-breakfast", title: "In-room breakfast", tags: ["breakfast", "room service", "order", "price", "cost"],
    body: "In-room breakfast is served 06:30–11:00 and costs 28.00 USD per guest." },
  { id: "bar", title: "Meridian Bar", tags: ["bar", "drink", "drinks", "cocktail", "wine", "beer"],
    body: "Meridian Bar on Level 1 is open daily 17:00–01:00." },
  { id: "gym", title: "Fitness Studio", tags: ["gym", "fitness", "workout", "exercise", "yoga"],
    body: "The Fitness Studio on Level 2 is open 24 hours. Use your room key to enter." },
  { id: "wifi", title: "Wi-Fi", tags: ["wifi", "wi-fi", "internet", "password", "network"],
    body: "Wi-Fi is free throughout the hotel. Network: Aurelia-Guest. Sign in with your room number and surname." },
  { id: "airport", title: "Airport transfer", tags: ["airport", "taxi", "transfer", "car", "cab", "price"],
    body: "A sedan airport transfer costs 65.00 USD one way. Please book at least 4 hours ahead." },
  { id: "laundry", title: "Laundry", tags: ["laundry", "wash", "clothes", "iron", "dry cleaning"],
    body: "Laundry collected before 09:00 is returned the next day by 18:00. Prices are on the laundry list in your wardrobe." },
];

const STOP = new Set(["the", "a", "an", "is", "are", "what", "when", "where", "does", "do", "i", "can", "my", "to", "of", "at", "for", "time", "you", "how", "it", "in", "on", "and", "or", "please", "there", "your"]);

/** Simple keyword retrieval. Returns the best fact, or null when nothing matches well enough. */
export function findFact(question: string): Fact | null {
  const words = question.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
  if (!words.length) return null;
  let best: Fact | null = null;
  let bestScore = 0;
  for (const f of FACTS) {
    const hay = `${f.title} ${f.body}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (f.tags.includes(w)) score += 3;
      else if (f.tags.some((t) => t.startsWith(w) || w.startsWith(t))) score += 2;
      else if (hay.includes(w)) score += 1;
    }
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return bestScore >= 3 ? best : null;
}
