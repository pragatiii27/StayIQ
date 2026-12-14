/**
 * Concierge, basic mode (no LLM needed).
 * Questions → answered only from verified facts. Requests → routed and created.
 * When an LLM provider is configured (Phase 5), it plugs in behind the same guardrails.
 */
import { classifyWithRules } from "@/lib/routing/rules";
import { DEPARTMENT_LABEL, type Person } from "./people";
import { findFact } from "./knowledge";
import { createGuestRequest, SLA_MIN, type ChatMsg, type DemoState } from "./model";

const ETA: Record<string, string> = { urgent: "right away", high: "within 30 minutes", normal: "within the hour", low: "today" };

export function conciergeReply(s: DemoState, guest: Person, message: string, now: number): { state: DemoState; reply: ChatMsg } {
  const text = message.trim();
  const c = classifyWithRules(text);
  const id = `m-${now}`;

  if (c.intent === "smalltalk") {
    const thanks = /thank/i.test(text);
    return { state: s, reply: { id, from: "concierge", at: now, text: thanks ? "You’re welcome. I’m here whenever you need anything." : `Hello ${guest.name.split(" ")[0]}. How can I help?` } };
  }

  if (c.intent === "information" || (c.intent === "unknown" && /\?\s*$/.test(text))) {
    const fact = findFact(text);
    if (fact) return { state: s, reply: { id, from: "concierge", at: now, text: fact.body, source: fact.title } };
    return {
      state: s,
      reply: { id, from: "concierge", at: now, handoff: true,
        text: "I don’t have that on file, and I won’t guess. Would you like me to ask the front desk to get back to you?" },
    };
  }

  if (c.intent === "human_handoff") {
    const { state, request } = createGuestRequest(s, guest, `Guest asked to speak with a team member: "${text}"`, now,
      { source: "concierge", title: "Guest wants to speak with staff", category: "front_desk" });
    return { state, reply: { id, from: "concierge", at: now, requestId: request.id,
      text: `Of course. I’ve asked the Front Desk to contact you in room ${guest.room}. Reference ${request.ref}.` } };
  }

  if (c.intent === "unknown") {
    return { state: s, reply: { id, from: "concierge", at: now,
      text: "Sorry, I didn’t quite get that. You can ask about hours and services, or tell me what you need — for example “two extra towels” or “the AC isn’t cooling”." } };
  }

  // service_request · booking · complaint → create a request
  const { state, request } = createGuestRequest(s, guest, text, now, { source: "concierge" });
  const dept = DEPARTMENT_LABEL[request.department];
  const lead = request.priority === "urgent"
    ? `This sounds urgent, so I’ve alerted ${dept} now.`
    : c.intent === "booking"
      ? `I’ve passed your booking request to ${dept}. They’ll confirm availability with you.`
      : `Done. I’ve sent this to ${dept}.`;
  const safety = request.priority === "urgent" ? " If you’re in danger, leave the room and call reception on 0 from any hotel phone." : "";
  return {
    state,
    reply: { id, from: "concierge", at: now, requestId: request.id,
      text: `${lead} Reference ${request.ref}. Expected ${ETA[request.priority]} (target ${SLA_MIN[request.priority]} min).${safety}` },
  };
}

export function appendChat(s: DemoState, guestId: string, ...msgs: ChatMsg[]): DemoState {
  return { ...s, chats: { ...s.chats, [guestId]: [...(s.chats[guestId] ?? []), ...msgs] } };
}
