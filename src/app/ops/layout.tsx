"use client";
import { StaffShell } from "@/components/app/StaffShell";

export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
