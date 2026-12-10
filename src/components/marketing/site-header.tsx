"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const links = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#mobile", label: "Mobile" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sitebar">
      <div className="m-wrap sitebar-inner">
        <Link href="/" className="m-brand">
          <span className="logo" aria-hidden="true">A</span>
          ActivLead HQ
        </Link>
        <nav id="site-nav" className={open ? "m-nav open" : "m-nav"} aria-label="Primary">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>
          ))}
          <Link href="/signin" onClick={() => setOpen(false)}>Sign in</Link>
          <Link className="btn btn-primary" href="/signup" onClick={() => setOpen(false)}>Get started</Link>
        </nav>
        <div className="sitebar-end">
          <Link className="btn btn-primary header-cta" href="/signup">Get started</Link>
          <button
            type="button"
            className="icon-btn m-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
