"use client";

import { useState } from "react";
import { z } from "zod";
import { Button, Card } from "@/components/ui";

const Schema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  hotel: z.string().trim().min(2, "Please enter your hotel"),
  email: z.string().trim().email("Please enter a valid email"),
  rooms: z.string().optional(),
  message: z.string().trim().max(2000).optional(),
});

export function ContactForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const r = Schema.safeParse(data);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setSent(true);
  }

  if (sent) {
    return (
      <Card className="p-8">
        <p className="font-display text-3xl">Thank you.</p>
        <p className="mt-3 text-ink-2">We’ve got your details and will reply within one business day.</p>
        <p className="mt-6 rounded-lg bg-sand px-3 py-2 text-xs text-muted">Demo mode: this form isn’t connected to an inbox yet, so nothing was sent.</p>
      </Card>
    );
  }

  return (
    <Card className="p-7">
      <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
        <Field name="name" label="Your name" error={errors.name} autoComplete="name" />
        <Field name="hotel" label="Hotel" error={errors.hotel} autoComplete="organization" />
        <Field name="email" label="Work email" type="email" error={errors.email} autoComplete="email" />
        <label className="text-sm">
          <span className="font-medium">Rooms</span>
          <select name="rooms" className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3">
            <option>Under 60</option><option>60–150</option><option>150–400</option><option>400+</option>
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="font-medium">What would you like to improve?</span> <span className="text-muted">(optional)</span>
          <textarea name="message" rows={4} className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5" />
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" size="lg">Request a demo</Button>
        </div>
      </form>
    </Card>
  );
}

function Field({ name, label, error, type = "text", autoComplete }: { name: string; label: string; error?: string; type?: string; autoComplete?: string }) {
  return (
    <label className="text-sm">
      <span className="font-medium">{label}</span>
      <input name={name} type={type} autoComplete={autoComplete} aria-invalid={!!error} aria-describedby={error ? `${name}-err` : undefined}
             className={`mt-1.5 h-11 w-full rounded-xl border bg-surface px-3 ${error ? "border-[var(--st-urgent)]" : "border-line"}`} />
      {error && <span id={`${name}-err`} className="mt-1 block text-xs text-[var(--st-urgent)]">{error}</span>}
    </label>
  );
}
