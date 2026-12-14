import type { Metadata } from "next";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <section className="mx-auto grid max-w-6xl gap-14 px-5 py-20 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="kicker">Contact</p>
        <h1 className="font-display mt-4 text-5xl sm:text-6xl">Let’s look at your hotel.</h1>
        <p className="mt-5 max-w-md text-ink-2">Tell us a little about your property. We’ll set up a demo with your own floors, departments and services.</p>
        <dl className="mt-10 space-y-4 text-sm">
          <div><dt className="text-muted">Email</dt><dd className="font-medium">hello@stayiq.demo</dd></div>
          <div><dt className="text-muted">Response time</dt><dd className="font-medium">Within one business day</dd></div>
        </dl>
      </div>
      <ContactForm />
    </section>
  );
}
