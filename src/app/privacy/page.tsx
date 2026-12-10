import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main id="content" className="landing">
      <h1>Privacy</h1>
      <p>Account data for this copy stays in the Postgres database on this computer. The fictional demo stays in the browser. Verification and invitation links are shown on screen because no mail service is connected.</p>
      <p>Drafts are not stored. The audit records that a draft was requested or copied, not the message. Customer phone numbers and email addresses are not sent to a model, because no external model is named. They are also omitted from the founder overview.</p>
      <p>An owner can delete the business from Settings. That removes the local account and its inquiries. Card numbers are not stored. Stripe, when configured, is the payment processor. Customer data is not used to train a model.</p>
      <p>Proposed local recovery is a daily database dump, with a target of restoring within four hours. That target is not a production measurement.</p>
      <p><Link href="/">Back</Link> · <Link href="/terms">Terms</Link></p>
    </main>
  );
}
