import Link from "next/link";

export default function TermsPage() {
  return (
    <main id="content" className="landing">
      <h1>Terms</h1>
      <p>ActivLead HQ on this computer is a local pilot workspace. It helps a business record inquiries and follow-ups. It does not send email or text, and it does not book work or take a card payment from this page.</p>
      <p>A plan changes only when a signed Stripe notice is applied. Returning from checkout does not grant access. Drafts are for a person to review and copy. Copying a draft is not a recorded contact and is not delivery.</p>
      <p>The business owner is responsible for the messages they send outside ActivLead HQ and for the customer details they type in. This copy is not a production deployment.</p>
      <p><Link href="/">Back</Link> · <Link href="/privacy">Privacy</Link></p>
    </main>
  );
}
