import { z } from "zod";

// Single source of truth for enums. Must match supabase/migrations/*core_schema.sql.
export const ROLES = ["super_admin", "hotel_admin", "hotel_manager", "department_head", "staff", "guest"] as const;
export const CATEGORIES = [
  "housekeeping", "maintenance", "room_service", "laundry",
  "concierge", "transportation", "front_desk", "other",
] as const;
export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export const STATUSES = [
  "new", "queued", "assigned", "in_progress", "on_hold", "completed", "cancelled", "escalated",
] as const;
export const DEPARTMENTS = ["housekeeping", "engineering", "front-desk", "room-service", "concierge"] as const;

export const Role = z.enum(ROLES);
export const Category = z.enum(CATEGORIES);
export const Priority = z.enum(PRIORITIES);
export const Status = z.enum(STATUSES);
export const DepartmentSlug = z.enum(DEPARTMENTS);

export type Role = z.infer<typeof Role>;
export type Category = z.infer<typeof Category>;
export type Priority = z.infer<typeof Priority>;
export type Status = z.infer<typeof Status>;
export type DepartmentSlug = z.infer<typeof DepartmentSlug>;

export const Intent = z.enum([
  "service_request", // wants something done
  "information",     // asking a question about the hotel
  "booking",         // reservation (table, spa, transfer)
  "complaint",
  "human_handoff",   // explicitly wants a person
  "smalltalk",
  "unknown",
]);
export type Intent = z.infer<typeof Intent>;

/** What a classifier (rules or LLM) proposes. Never trusted directly. */
export const RoutingSuggestion = z.object({
  intent: Intent,
  category: Category,
  department: DepartmentSlug,
  priority: Priority,
  title: z.string().min(3).max(140),
  entities: z.object({
    items: z.array(z.string().max(60)).max(10).default([]),
    quantity: z.number().int().min(1).max(50).optional(),
    time: z.string().max(40).optional(),
    location: z.string().max(80).optional(),
  }).default({ items: [] }),
  confidence: z.number().min(0).max(1),
});
export type RoutingSuggestion = z.infer<typeof RoutingSuggestion>;

/** Guest → server payload for a manual request. Room/stay are NOT accepted from the client. */
export const CreateRequestInput = z.object({
  message: z.string().trim().min(3).max(2000),
  category: Category.optional(),
  serviceId: z.string().uuid().optional(),
}).strict();
export type CreateRequestInput = z.infer<typeof CreateRequestInput>;

export const TransitionInput = z.object({
  to: Status,
  note: z.string().trim().max(1000).optional(),
  internal: z.boolean().default(false),
}).strict();

export const FeedbackInput = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
  requestId: z.string().uuid().optional(),
}).strict();

export const AnalyticsQuery = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  department: DepartmentSlug.optional(),
  category: Category.optional(),
}).refine((q) => q.to > q.from, { message: "`to` must be after `from`" })
  .refine((q) => q.to.getTime() - q.from.getTime() <= 366 * 864e5, { message: "Range is limited to one year" });
