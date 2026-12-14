import { describe, expect, it } from "vitest";
import { can, canTransition, homeFor, type Actor, type RequestRef } from "@/lib/auth/permissions";

const H1 = "hotel-1", H2 = "hotel-2", HK = "dept-hk", ENG = "dept-eng";
const req: RequestRef = { hotelId: H1, departmentId: HK, stayId: "stay-1" };

const actor = (o: Partial<Actor>): Actor => ({ userId: "u", role: "staff", hotelId: H1, ...o });

describe("permission matrix", () => {
  it("guest sees only own stay's requests", () => {
    expect(can(actor({ role: "guest", activeStayId: "stay-1" }), "request.view", req)).toBe(true);
    expect(can(actor({ role: "guest", activeStayId: "stay-2" }), "request.view", req)).toBe(false);
  });

  it("guest never sees internal notes or changes status", () => {
    const g = actor({ role: "guest", activeStayId: "stay-1" });
    expect(can(g, "request.view.internal", req)).toBe(false);
    expect(can(g, "request.transition", req)).toBe(false);
    expect(can(g, "map.requests")).toBe(false);
  });

  it("guest without active stay cannot create", () => {
    expect(can(actor({ role: "guest", activeStayId: null }), "request.create")).toBe(false);
  });

  it("staff scoped to department", () => {
    expect(can(actor({ departmentId: HK }), "request.transition", req)).toBe(true);
    expect(can(actor({ departmentId: ENG }), "request.transition", req)).toBe(false);
    expect(can(actor({ departmentId: HK }), "request.assign", req)).toBe(false);
  });

  it("department head assigns only in own department", () => {
    expect(can(actor({ role: "department_head", departmentId: HK }), "request.assign", req)).toBe(true);
    expect(can(actor({ role: "department_head", departmentId: ENG }), "request.assign", req)).toBe(false);
  });

  it("tenant isolation: other hotel's admin is denied everything on this request", () => {
    const other = actor({ role: "hotel_admin", hotelId: H2 });
    for (const a of ["request.view", "request.transition", "request.assign", "request.view.internal"] as const) {
      expect(can(other, a, req)).toBe(false);
    }
  });

  it("only super admin manages tenants", () => {
    expect(can(actor({ role: "hotel_admin" }), "tenants.manage")).toBe(false);
    expect(can(actor({ role: "super_admin", hotelId: null }), "tenants.manage")).toBe(true);
  });

  it("state machine matches the database", () => {
    expect(canTransition("queued", "in_progress")).toBe(true);
    expect(canTransition("completed", "queued")).toBe(false);
    expect(canTransition("in_progress", "completed")).toBe(true);
  });

  it("role landing pages", () => {
    expect(homeFor("guest")).toBe("/stay");
    expect(homeFor("staff")).toBe("/ops");
    expect(homeFor("hotel_manager")).toBe("/manage");
  });
});
