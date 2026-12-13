import Link from "next/link";
import { ProductPreview } from "@/components/marketing/product-preview";
import { SiteHeader } from "@/components/marketing/site-header";

const audiences = ["Web developers", "Digital agencies", "Consultants", "Service businesses"];

export function LandingPage() {
  return (
    <div className="marketing">
      <SiteHeader />
      <div className="hero-wrap">
        <div className="hero-glow" aria-hidden="true" />
        <section className="hero" id="content" tabIndex={-1}>
          <div className="m-wrap">
            <p className="eyebrow">Lead acquisition and follow-up</p>
            <h1>Find more leads. Follow up faster. <span>Win more business.</span></h1>
            <p className="hero-copy">Capture inquiries, prioritize your next action, and keep opportunities moving in one focused workspace.</p>
            <div className="hero-actions">
              <Link className="btn btn-primary" href="/signin">Sign in</Link>
              <a className="btn" href="#how-it-works">See how it works</a>
            </div>
          </div>
        </section>
      </div>
      <div className="preview-slot">
        <div className="m-wrap">
          <ProductPreview />
        </div>
      </div>
      <main>
        <div className="m-wrap">
          <p className="audience" aria-label="Who it is for">
            {audiences.map((label) => <span key={label}>{label}</span>)}
          </p>
          <section className="m-section" id="product" aria-labelledby="benefits-title">
            <div className="section-head">
              <h2 id="benefits-title" className="section-title">Every inquiry has a next step. Make sure it gets taken.</h2>
              <p className="section-copy">For independent developers, agencies, and consultants. ActivLead HQ keeps the next action visible. It does not send messages for you.</p>
            </div>
            <div className="bento">
              <article className="wide">
                <div className="mini-ui" aria-hidden="true">
                  <span className="mini-field">Website form</span>
                  <span className="mini-field">Northwind Studio · Website rebuild</span>
                  <span className="mini-btn">Add inquiry</span>
                </div>
                <h3>Capture inquiries</h3>
                <p>Add someone manually or embed an inquiry form on a website. CSV import and inbound webhooks are not in this release.</p>
              </article>
              <article>
                <div className="mini-ui" aria-hidden="true">
                  <span className="mini-row"><i /> Overdue</span>
                  <span className="mini-row"><i /> Due today</span>
                </div>
                <h3>Prioritize</h3>
                <p>The queue shows who is overdue and who is due today.</p>
              </article>
              <article>
                <div className="mini-ui chips-ui" aria-hidden="true">
                  <span>New</span><span>Contacted</span><span>Won</span>
                </div>
                <h3>Pipeline and next actions</h3>
                <p>You record the next step. Nothing is contacted automatically.</p>
              </article>
              <article>
                <div className="mini-ui bars" aria-hidden="true">
                  <span style={{ width: "78%" }} />
                  <span style={{ width: "52%" }} />
                  <span style={{ width: "34%" }} />
                </div>
                <h3>Source attribution</h3>
                <p>Website form, manual entry, phone, or referral stays with each inquiry.</p>
              </article>
              <article>
                <div className="mini-ui bars" aria-hidden="true">
                  <span style={{ width: "88%" }} />
                  <span style={{ width: "64%" }} />
                  <span style={{ width: "40%" }} />
                </div>
                <h3>Reporting</h3>
                <p>New inquiries, attempts, customers reached, and won work for the range you choose.</p>
              </article>
            </div>
          </section>
          <section className="m-section" id="how-it-works" aria-labelledby="flow-title">
            <div className="section-head">
              <h2 id="flow-title" className="section-title">From inquiry to next action</h2>
            </div>
            <div className="flow">
              <article>
                <span>01</span>
                <h3>Capture</h3>
                <p>A form records Northwind Studio asking about a website rebuild, or you add that inquiry yourself.</p>
              </article>
              <article>
                <span>02</span>
                <h3>Prioritize</h3>
                <p>The follow-up time decides whether it is overdue or waiting. You choose who to open next.</p>
              </article>
              <article>
                <span>03</span>
                <h3>Follow through</h3>
                <p>Record the conversation and schedule the next follow-up. ActivLead HQ does not send the message.</p>
              </article>
            </div>
          </section>
          <section className="m-section" id="mobile" aria-labelledby="mobile-title">
            <div className="pwa-band">
              <div>
                <h2 id="mobile-title" className="section-title">Your office is wherever business happens.</h2>
                <ul className="checks">
                  <li>Install it from a supported browser, or keep using the browser.</li>
                  <li>The phone opens the same follow-up queue.</li>
                  <li>Offline Quick Add and contact notes stay on this device until you reconnect, and they are removed when you sign out.</li>
                </ul>
                <Link className="btn btn-primary" href="/signin">Sign in</Link>
              </div>
              <div className="phone" aria-hidden="true">
                <div className="phone-screen">
                  <strong>Today</strong>
                  <span className="mini-row"><i /> Northwind Studio</span>
                  <span className="mini-row"><i /> Harbor &amp; Co</span>
                  <span className="mini-btn">Record contact</span>
                </div>
              </div>
            </div>
          </section>
          <section className="m-section" id="faq" aria-labelledby="faq-title">
            <div className="section-head">
              <h2 id="faq-title" className="section-title">Get to know ActivLead HQ.</h2>
            </div>
            <div className="faq">
              <details>
                <summary>Who is it for?</summary>
                <p>Independent developers, web and mobile agencies, and automation consultants. Selected service businesses can use the same follow-up workspace.</p>
              </details>
              <details>
                <summary>How is this different from a CRM?</summary>
                <p>It keeps the inquiry, the source, and the next follow-up in one place. It does not replace a large CRM, a mailbox, or a phone system.</p>
              </details>
              <details>
                <summary>Can I use it on my phone?</summary>
                <p>Yes. The workspace adapts to a phone, and you can install it where the browser offers that option. Skipping install still leaves the browser workspace.</p>
              </details>
              <details>
                <summary>How do inquiries get in?</summary>
                <p>Manual quick add and an embeddable inquiry form are the intake channels in this release. CSV import, webhooks, and connected email intake are not available.</p>
              </details>
              <details>
                <summary>Does AI write the replies?</summary>
                <p>Not as a live model. An owner can opt into a reviewed template and copy it. Copying is not sending, and no external model is called.</p>
              </details>
              <details>
                <summary>What is available now?</summary>
                <p>This is a private pilot. Accounts are issued to named businesses. Sign in if you already have one. Email and text are not sent. Checkout does not change a plan.</p>
              </details>
            </div>
          </section>
          <section className="final-cta" aria-labelledby="cta-title">
            <h2 id="cta-title" className="section-title">Don&apos;t let the next lead slip away.</h2>
            <p>Sign in if your business is already on the private pilot.</p>
            <Link className="btn btn-primary" href="/signin">Sign in</Link>
          </section>
          <footer className="m-footer">
            <Link href="/" className="m-brand">
              <span className="logo" aria-hidden="true">A</span>
              ActivLead HQ
            </Link>
            <nav aria-label="Legal and account">
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/signin">Sign in</Link>
            </nav>
          </footer>
        </div>
      </main>
    </div>
  );
}
