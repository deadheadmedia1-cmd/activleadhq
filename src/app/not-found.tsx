import Link from "next/link";

export default function NotFound() {
  return (
    <main id="content" className="landing">
      <h1>Page not found</h1>
      <p>That address is not part of ActivLead HQ.</p>
      <p><Link href="/">Back to ActivLead HQ</Link></p>
    </main>
  );
}
