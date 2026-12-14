"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { Role } from "@/lib/domain/schemas";
import type { Person } from "@/lib/demo/people";
import { useSession } from "@/lib/demo/store";
import { Loading } from "@/components/ui";

/** Client-side guard for demo mode. With Supabase, the same check runs on the server (proxy.ts + RLS). */
export function RoleGate({ roles, children }: { roles: Role[]; children: (user: Person) => ReactNode }) {
  const { ready, user } = useSession();
  const router = useRouter();
  const allowed = !!user && roles.includes(user.role);
  useEffect(() => { if (ready && !allowed) router.replace("/login"); }, [ready, allowed, router]);
  if (!ready || !allowed) return <Loading />;
  return <>{children(user)}</>;
}
