import Link from "next/link";
import { Logo } from "@/components/ui";
import { HeaderBar } from "./HeaderBar";

const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/#guests", label: "For guests" },
  { href: "/#teams", label: "For teams" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  return <HeaderBar nav={NAV} />;
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">Intelligence behind every stay. Guest requests, hotel operations and management insight in one place.</p>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Product</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link href="/#how" className="hover:text-ink">How it works</Link></li>
            <li><Link href="/pricing" className="hover:text-ink">Pricing</Link></li>
            <li><Link href="/login" className="hover:text-ink">Live demo</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Company</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link href="/contact" className="hover:text-ink">Contact</Link></li>
            <li><Link href="/login" className="hover:text-ink">Sign in</Link></li>
          </ul>
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-10 text-xs text-muted">© 2026 STAYIQ. The Aurelia Grand is a fictional demo hotel.</p>
    </footer>
  );
}
