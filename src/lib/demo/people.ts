import type { DepartmentSlug, Role } from "@/lib/domain/schemas";

export type Person = {
  id: string;
  name: string;
  role: Role;
  title: string;
  department?: DepartmentSlug;
  room?: string;
  stay?: { checkIn: string; checkOut: string; nights: number; confirmation: string };
};

// Fictional demo accounts for The Aurelia Grand.
export const PEOPLE: Person[] = [
  { id: "guest-meera", name: "Meera Kapoor", role: "guest", title: "Guest", room: "402",
    stay: { checkIn: "Sun 13 Dec", checkOut: "Thu 17 Dec", nights: 4, confirmation: "AUR-7Q4K2" } },
  { id: "guest-daniel", name: "Daniel Okafor", role: "guest", title: "Guest", room: "518",
    stay: { checkIn: "Sat 12 Dec", checkOut: "Tue 15 Dec", nights: 3, confirmation: "AUR-9M2X8" } },
  { id: "staff-tomas", name: "Tomas Reyes", role: "staff", title: "Room Attendant", department: "housekeeping" },
  { id: "staff-kenji", name: "Kenji Watanabe", role: "staff", title: "Maintenance Technician", department: "engineering" },
  { id: "staff-riya", name: "Riya Desai", role: "staff", title: "Guest Services Agent", department: "front-desk" },
  { id: "staff-arun", name: "Arun Mehta", role: "staff", title: "In-Room Dining", department: "room-service" },
  { id: "staff-lea", name: "Léa Martin", role: "staff", title: "Concierge", department: "concierge" },
  { id: "mgr-sofia", name: "Sofia Lindqvist", role: "hotel_manager", title: "General Manager" },
];

export const personById = (id: string | null | undefined) => PEOPLE.find((p) => p.id === id);

export const DEPARTMENT_LABEL: Record<DepartmentSlug, string> = {
  housekeeping: "Housekeeping",
  engineering: "Engineering",
  "front-desk": "Front Desk",
  "room-service": "In-Room Dining",
  concierge: "Concierge",
};

export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
