"use client";
import { StaffShell } from "@/components/app/StaffShell";

export default function ManageLayout({ children }: { children: React.ReactNode }) {
  return <StaffShell managerOnly>{children}</StaffShell>;
}
