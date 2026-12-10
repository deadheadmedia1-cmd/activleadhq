import Link from "next/link";

export default function HomePage() {
  return (
    <main id="content" className="landing">
      <p className="brand-lockup"><span className="logo" aria-hidden="true">A</span> ActivLead HQ</p>
      <h1>See which inquiry needs you next</h1>
      <p>ActivLead HQ helps an owner of a service business follow up on customer inquiries without a complicated CRM.</p>
      <p>The local demo uses fictional customers and stays in this browser. It does not send email or text.</p>
      <p>Create a business to save inquiries in a database on this computer. Email is not sent. A verification link is shown on screen. Stripe can change a plan only after a signed notice, and this computer is not configured to charge a card. Drafts use a reviewed template until a provider is named. Nothing is sent, and this copy is not deployed.</p>
      <p><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></p>
      <p className="actions">
        <Link className="btn btn-primary" href="/signup">Create a business</Link>
        <Link className="btn" href="/signin">Sign in</Link>
        <Link className="btn" href="/demo">Open the local demo</Link>
      </p>
    </main>
  );
}
