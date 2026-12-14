import { describe, expect, it } from "vitest";
import { addNote, cancelByGuest, createGuestRequest, createSeedState, guestView, rate, staffView, transition } from "@/lib/demo/model";
import { conciergeReply } from "@/lib/demo/concierge";
import { insights, summarize, toCsv } from "@/lib/analytics";
import { findFact } from "@/lib/demo/knowledge";
import { personById } from "@/lib/demo/people";

const NOW = Date.UTC(2026, 11, 14, 12);
const meera = personById("guest-meera")!;
const daniel = personById("guest-daniel")!;
const tomas = personById("staff-tomas")!;
const kenji = personById("staff-kenji")!;
const sofia = personById("mgr-sofia")!;

describe("seed", () => {
  it("is deterministic and has history + open work", () => {
    const a = createSeedState(NOW), b = createSeedState(NOW);
    expect(a.requests.length).toBe(b.requests.length);
    expect(a.requests.filter((r) => r.status === "completed").length).toBeGreaterThan(150);
    expect(a.requests.filter((r) => r.status !== "completed").length).toBe(9);
  });
});

describe("guest → staff → guest workflow", () => {
  it("routes, lets the right staff act, and hides internal notes from the guest", () => {
    let s = createSeedState(NOW);
    const { state, request } = createGuestRequest(s, meera, "I need two extra towels", NOW);
    s = state;
    expect(request).toMatchObject({ room: "402", department: "housekeeping", status: "queued" });

    expect(() => transition(s, request.id, "in_progress", kenji, NOW)).toThrow(/department/);
    s = transition(s, request.id, "in_progress", tomas, NOW + 60_000, "On my way");
    s = addNote(s, request.id, tomas, "Linen cart on 4 is empty", true, NOW + 90_000);
    s = transition(s, request.id, "completed", tomas, NOW + 600_000, "Delivered");

    const mine = guestView(s, meera).find((r) => r.id === request.id)!;
    expect(mine.status).toBe("completed");
    expect(mine.assigneeId).toBe("staff-tomas");
    expect(mine.history.some((h) => h.note === "Linen cart on 4 is empty")).toBe(false);
    expect(mine.history.some((h) => h.note === "On my way")).toBe(true);

    expect(guestView(s, daniel).some((r) => r.id === request.id)).toBe(false);
    expect(staffView(s, kenji).some((r) => r.id === request.id)).toBe(false);
    expect(staffView(s, sofia).some((r) => r.id === request.id)).toBe(true);
  });

  it("guests can rate only their own finished requests, and cancel only before work starts", () => {
    let s = createSeedState(NOW);
    const { state, request } = createGuestRequest(s, meera, "Could I get extra pillows", NOW);
    s = state;
    expect(() => rate(s, request.id, meera, 5, undefined, NOW)).toThrow(/done/);
    s = transition(s, request.id, "in_progress", tomas, NOW);
    expect(() => cancelByGuest(s, request.id, meera, NOW)).toThrow(/already/);
    s = transition(s, request.id, "completed", tomas, NOW);
    expect(() => rate(s, request.id, daniel, 5, undefined, NOW)).toThrow(/Not your/);
    s = rate(s, request.id, meera, 5, "Quick!", NOW);
    expect(s.requests.find((r) => r.id === request.id)!.rating!.score).toBe(5);
  });

  it("invalid transitions are refused", () => {
    let s = createSeedState(NOW);
    const { state, request } = createGuestRequest(s, meera, "towels please", NOW);
    s = transition(state, request.id, "in_progress", tomas, NOW);
    s = transition(s, request.id, "completed", tomas, NOW);
    expect(() => transition(s, request.id, "queued", tomas, NOW)).toThrow(/Can't move/);
  });
});

describe("concierge (basic mode)", () => {
  it("answers questions only from verified facts", () => {
    const s = createSeedState(NOW);
    const r = conciergeReply(s, meera, "What time does the spa close?", NOW);
    expect(r.reply.text).toContain("21:00");
    expect(r.reply.source).toBe("Solenne Spa");
    expect(r.state.requests.length).toBe(s.requests.length);
  });

  it("refuses to guess unknown facts and offers a handoff", () => {
    const r = conciergeReply(createSeedState(NOW), meera, "Is there a helipad on the roof?", NOW);
    expect(r.reply.handoff).toBe(true);
    expect(r.reply.text).toMatch(/won’t guess/);
  });

  it("turns a request into a routed ticket with a reference", () => {
    const s = createSeedState(NOW);
    const r = conciergeReply(s, meera, "The air conditioning in my room is leaking", NOW);
    const req = r.state.requests[0];
    expect(req).toMatchObject({ department: "engineering", priority: "high", room: "402", source: "concierge" });
    expect(r.reply.text).toContain(req.ref);
  });

  it("hazards are urgent and include safety advice", () => {
    const r = conciergeReply(createSeedState(NOW), meera, "There is smoke coming from the minibar", NOW);
    expect(r.state.requests[0].priority).toBe("urgent");
    expect(r.reply.text).toMatch(/call reception/);
  });

  it("knowledge search finds wifi and pool", () => {
    expect(findFact("what's the wifi password")?.id).toBe("wifi");
    expect(findFact("when is the pool open")?.id).toBe("pool");
    expect(findFact("hello")).toBeNull();
  });
});

describe("analytics", () => {
  const s = createSeedState(NOW);
  const DAY = 86_400_000;
  const cur = summarize(s.requests, { from: NOW - 14 * DAY, to: NOW + DAY });
  const prev = summarize(s.requests, { from: NOW - 28 * DAY, to: NOW - 14 * DAY });

  it("computes metrics from records", () => {
    expect(cur.total).toBeGreaterThan(0);
    expect(cur.open).toBe(9);
    expect(cur.slaPct).toBeGreaterThanOrEqual(0);
    expect(cur.byDepartment.reduce((a, d) => a + d.total, 0)).toBe(cur.total);
  });

  it("insights are backed by data and find the seeded trends", () => {
    const ins = insights(cur, prev);
    expect(ins.length).toBeGreaterThan(0);
    for (const i of ins) expect(i.data).toMatch(/\d/);
    expect(ins.find((i) => i.id === "volume")?.text).toMatch(/up/);
    expect(ins.find((i) => i.id === "speed")?.text).toMatch(/improved/);
  });

  it("department filter narrows everything", () => {
    const hk = summarize(s.requests, { from: NOW - 14 * DAY, to: NOW + DAY }, { department: "housekeeping" });
    expect(hk.byDepartment).toHaveLength(1);
    expect(hk.total).toBe(hk.byDepartment[0].total);
  });

  it("CSV export escapes quotes", () => {
    const csv = toCsv([{ ...s.requests[0], title: 'Say "hi"' }]);
    expect(csv.split("\n")[1]).toContain('"Say ""hi"""');
  });
});
