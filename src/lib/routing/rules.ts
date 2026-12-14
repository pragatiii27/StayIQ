import type { Category, DepartmentSlug, Intent, Priority, RoutingSuggestion } from "@/lib/domain/schemas";

/**
 * Deterministic classifier. Used:
 *  1) when no LLM is configured or the LLM fails/times out, and
 *  2) always, as a cross-check on the LLM (safety floor for priority, sanity check for category).
 */

export const CATEGORY_DEPARTMENT: Record<Category, DepartmentSlug> = {
  housekeeping: "housekeeping",
  laundry: "housekeeping",
  maintenance: "engineering",
  room_service: "room-service",
  concierge: "concierge",
  transportation: "concierge",
  front_desk: "front-desk",
  other: "front-desk",
};

type Rule = { category: Category; patterns: RegExp[]; weight: number };

const w = (s: string) => new RegExp(`\\b(${s})\\b`, "i");

const RULES: Rule[] = [
  { category: "maintenance", weight: 3, patterns: [
    w("air ?con(ditioning|ditioner)?|a\\.?c\\.?|hvac|heater|heating|thermostat"),
    w("leak(ing|s)?|drip(ping)?|flood(ing|ed)?|clog(ged)?|blocked|drain"),
    w("broken|not working|doesn'?t work|won'?t (turn|work|open|close|flush)|stopped working|faulty"),
    w("light(s|bulb)?|bulb|socket|power|electric(ity|al)?|tv|television|remote|fridge|minibar fridge|safe"),
    w("toilet|shower|tap|faucet|sink|plumbing|hot water|cold water|door lock|key ?card"),
    w("burning smell|smell of (burning|gas)|smoke|sparks?|smoke alarm|fire alarm|gas"),
  ]},
  { category: "housekeeping", weight: 2, patterns: [
    w("towels?|pillows?|blankets?|sheets?|linen|duvet|bathrobe|robes?|slippers?"),
    w("toiletr(y|ies)|shampoo|soap|toilet paper|tissues?|amenit(y|ies) kit"),
    w("clean(ing|ed)?|tidy|make up (the|my) room|turn ?down|vacuum|trash|garbage|bin"),
  ]},
  { category: "laundry", weight: 3, patterns: [w("laundry|dry ?clean(ing)?|iron(ing)?|press(ing)?|wash my")] },
  { category: "room_service", weight: 3, patterns: [
    w("room service|in-?room dining|order (food|breakfast|lunch|dinner)|hungry"),
    w("breakfast|lunch|dinner|snack|sandwich|coffee|tea|menu|meal"),
  ]},
  { category: "transportation", weight: 3, patterns: [w("taxi|cab|airport|transfer|pick ?up from|drop (me )?(off|at)|car|chauffeur|shuttle")] },
  { category: "concierge", weight: 2, patterns: [
    w("book(ing)?|reserv(e|ation)|table|spa|massage|treatment|tickets?|tour|recommend(ation)?"),
  ]},
  { category: "front_desk", weight: 2, patterns: [
    w("check ?-?out|check ?-?in|late check|early check|bill|invoice|receipt|invoice|wake ?-?up call|lost|change (my )?room|upgrade"),
  ]},
];

/** Safety words force a priority floor no LLM can lower. */
const URGENT = w("fire|smoke|burning smell|gas|sparks?|electric shock|shock(ed)?|injur(y|ed)|bleeding|unconscious|medical|ambulance|emergency|can'?t breathe|trapped|stuck in (the )?lift|intruder|threat");
const HIGH = w("leak(ing)?|flood(ing|ed)?|water (on|everywhere)|no (hot )?water|no power|locked out|overflow(ing)?|ceiling|urgent|asap|immediately|right now");
const LOW = w("whenever|no rush|tomorrow|later|when (you|someone) (can|has time)");

const INFO_Q = /^(what|when|where|how|is|are|do|does|can i|could i|which)\b|\?\s*$/i;
const HANDOFF = w("(speak|talk) to (a |an )?(human|person|someone|manager|staff)|real person|agent|operator");
const COMPLAINT = w("complain(t)?|terrible|awful|unacceptable|disappointed|rude|dirty|noisy|noise");
const SMALLTALK = /^(hi|hello|hey|thanks|thank you|good (morning|evening|night)|ok|okay)[!. ]*$/i;
const ACTION = w("i need|i want|i'?d like|can (you|someone)|could (you|someone)|please|send|bring|fix|order|book|reserve|need");

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 3 };
const ITEM_WORDS = /\b(towels?|pillows?|blankets?|bathrobes?|robes?|slippers?|toothbrush(es)?|shampoo|soap|toilet paper|water bottles?|hangers?|sheets?)\b/gi;

export function extractEntities(text: string): RoutingSuggestion["entities"] {
  const items = Array.from(new Set((text.match(ITEM_WORDS) ?? []).map((s) => s.toLowerCase())));
  let quantity: number | undefined;
  const qn = text.match(/\b(\d{1,2})\s+(extra\s+|more\s+|fresh\s+)?[a-z]/i);
  if (qn) quantity = Number(qn[1]);
  else {
    const qw = text.toLowerCase().match(/\b(one|two|three|four|five|six|couple|few)\b/);
    if (qw) quantity = NUMBER_WORDS[qw[1]];
  }
  const time = text.match(/\b(at\s+)?(\d{1,2}([:.]\d{2})?\s?(am|pm)|\d{1,2}[:.]\d{2}|tonight|tomorrow( morning| evening)?|now)\b/i)?.[0];
  const location = text.match(/\b(room\s*\d{3,4}|bathroom|balcony|bedroom|lobby|pool|spa|restaurant)\b/i)?.[0];
  return {
    items,
    ...(quantity && quantity <= 50 ? { quantity } : {}),
    ...(time ? { time: time.trim() } : {}),
    ...(location ? { location: location.toLowerCase() } : {}),
  };
}

export function safetyPriority(text: string): { floor: Priority | null; urgentRule: string | null } {
  const u = text.match(URGENT);
  if (u) return { floor: "urgent", urgentRule: u[0].toLowerCase() };
  if (HIGH.test(text)) return { floor: "high", urgentRule: null };
  return { floor: null, urgentRule: null };
}

function titleFor(category: Category, text: string, items: string[]): string {
  if (items.length) return `${items.slice(0, 3).map((i) => i[0].toUpperCase() + i.slice(1)).join(", ")} request`;
  const firstSentence = text.split(/[.!?\n]/)[0].trim();
  const t = firstSentence.length >= 3 ? firstSentence : category.replace("_", " ");
  return (t.length > 80 ? t.slice(0, 77) + "…" : t).replace(/^./, (c) => c.toUpperCase());
}

export function classifyWithRules(raw: string): RoutingSuggestion {
  const text = raw.normalize("NFKC").trim();
  const scores = new Map<Category, number>();
  for (const rule of RULES) {
    const hits = rule.patterns.filter((p) => p.test(text)).length;
    if (hits) scores.set(rule.category, (scores.get(rule.category) ?? 0) + hits * rule.weight);
  }
  // "breakfast" + "book a table" → concierge beats room service when booking language is present
  if (/\b(book|reserve|table)\b/i.test(text) && scores.has("room_service")) {
    scores.set("concierge", (scores.get("concierge") ?? 0) + 2);
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;
  const category: Category = top?.[0] ?? "other";
  const total = ranked.reduce((s, [, v]) => s + v, 0);
  const confidence = top ? Math.min(0.95, 0.4 + (top[1] / total) * 0.4 + Math.min(top[1], 6) * 0.025 - (second ? 0.05 : 0)) : 0.2;

  const { floor } = safetyPriority(text);
  const priority: Priority = floor ?? (LOW.test(text) ? "low" : category === "maintenance" ? "high" : "normal");

  let intent: Intent;
  if (HANDOFF.test(text)) intent = "human_handoff";
  else if (SMALLTALK.test(text)) intent = "smalltalk";
  else if (COMPLAINT.test(text)) intent = "complaint";
  else if (/\b(book|reserve|reservation)\b/i.test(text)) intent = "booking";
  else if (INFO_Q.test(text) && !ACTION.test(text) && !/\b(is|are) (leak|broken|not working)/i.test(text)) intent = "information";
  else if (top) intent = "service_request";
  else intent = "unknown";

  const entities = extractEntities(text);
  return {
    intent,
    category,
    department: CATEGORY_DEPARTMENT[category],
    priority,
    title: titleFor(category, text, entities.items),
    entities,
    confidence: Number(confidence.toFixed(2)),
  };
}
