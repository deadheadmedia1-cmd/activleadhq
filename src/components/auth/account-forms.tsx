"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type Payload = { message?: string; next?: string; verificationPath?: string; secret?: string; otpauth?: string; mode?: string };

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; payload: Payload }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-activlead-request": "1" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as Payload;
  return { ok: response.ok, payload };
}

export function SignupForm() {
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [path, setPath] = useState("");
  const [message, setMessage] = useState("");

  async function submit() {
    setError("");
    const result = await postJson("/api/auth/signup", { name, business, email, password });
    if (!result.ok) {
      setError(result.payload.message ?? "The business was not created.");
      return;
    }
    setMessage(result.payload.message ?? "");
    setPath(result.payload.verificationPath ?? "");
  }

  return (
    <AuthSplit
      title="Private pilot"
      intro="Only a named business can create an account while the pilot list is on. Use at least 15 characters. If email is not connected, the verification link appears here."
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {path ? <p>Verification link: <a href={path}>{path}</a></p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Field id="signup-name" label="Your name" value={name} onChange={setName} autoComplete="name" />
        <Field id="signup-business" label="Business name" value={business} onChange={setBusiness} autoComplete="organization" />
        <Field id="signup-email" label="Email" value={email} onChange={setEmail} type="email" autoComplete="username" />
        <Field id="signup-password" label="Password" value={password} onChange={setPassword} type="password" autoComplete="new-password" />
        <button className="btn btn-primary" type="submit">Create business</button>
      </form>
      <p className="auth-switch">Already have an account? <Link href="/signin">Sign in</Link></p>
    </AuthSplit>
  );
}

export function SigninForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    const result = await postJson("/api/auth/signin", { email, password });
    if (!result.ok || !result.payload.next) {
      setError(result.payload.message ?? "Sign-in did not succeed.");
      return;
    }
    window.location.assign(result.payload.next);
  }

  return (
    <AuthSplit title="Sign in" intro="Sign in to your business account.">
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Field id="signin-email" label="Email" value={email} onChange={setEmail} type="email" autoComplete="username" />
        <Field id="signin-password" label="Password" value={password} onChange={setPassword} type="password" autoComplete="current-password" />
        <button className="btn btn-primary" type="submit">Sign in</button>
      </form>
    </AuthSplit>
  );
}

function AuthSplit({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main id="content" className="auth-split">
      <section className="auth-form-pane">
        <Link href="/" className="m-brand auth-home">
          <span className="logo" aria-hidden="true">A</span>
          ActivLead HQ
        </Link>
        <div className="auth-form-card">
          <span className="logo auth-mark" aria-hidden="true">A</span>
          <h1>{title}</h1>
          <p>{intro}</p>
          {children}
        </div>
      </section>
      <aside className="auth-brand-pane">
        <div className="auth-brand-copy">
          <p className="eyebrow">Lead acquisition and follow-up</p>
          <h2>Find more leads. Follow up faster. <span>Win more business.</span></h2>
          <p>Capture inquiries, prioritize your next action, and keep opportunities moving in one focused workspace.</p>
        </div>
        <div className="auth-mock" aria-hidden="true">
          <div className="auth-mock-bar"><span className="logo">A</span> Sample studio</div>
          <div className="auth-mock-metrics"><b>3</b><b>2</b><b>—</b><b>0</b></div>
          <div className="auth-mock-row"><span>Northwind Studio</span><i>New</i></div>
          <div className="auth-mock-row"><span>Harbor &amp; Co</span><i>New</i></div>
          <div className="auth-mock-row"><span>Lumen Consulting</span><i>New</i></div>
        </div>
      </aside>
    </main>
  );
}

export function VerifyForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    const result = await postJson("/api/auth/verify", { token });
    if (!result.ok || !result.payload.next) {
      setError(result.payload.message ?? "That link could not be verified.");
      return;
    }
    window.location.assign(result.payload.next);
  }

  return (
    <main id="content" className="landing">
      <h1>Verify your email</h1>
      <p>No mail service is connected. This confirms the link shown when the business was created.</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Field id="verify-token" label="Verification code" value={token} onChange={setToken} autoComplete="one-time-code" />
        <button className="btn btn-primary" type="submit">Verify</button>
      </form>
    </main>
  );
}

export function MfaForm() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    const response = await fetch("/api/auth/mfa", { headers: { "x-activlead-request": "1" }, cache: "no-store" });
    const payload = (await response.json()) as Payload;
    if (response.status === 401) {
      window.location.assign("/signin");
      return;
    }
    setSecret(payload.secret ?? "");
    setOtpauth(payload.otpauth ?? "");
    setLoaded(true);
  }

  async function submit() {
    setError("");
    const result = await postJson("/api/auth/mfa", { code });
    if (!result.ok) {
      setError(result.payload.message ?? "That code is not valid.");
      return;
    }
    window.location.assign("/app");
  }

  return (
    <main id="content" className="landing">
      <h1>Confirm it is you</h1>
      <p>The owner uses an authenticator app. No mail service is connected.</p>
      {!loaded ? <button type="button" className="btn" onClick={() => { void load(); }}>Show authenticator setup</button> : null}
      {secret ? (
        <>
          <p>Enter this secret in an authenticator app:</p>
          <p className="secret">{secret}</p>
          <p className="secret">{otpauth}</p>
        </>
      ) : null}
      {loaded && !secret ? <p>Enter the current 6-digit code from your authenticator app.</p> : null}
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Field id="mfa-code" label="6-digit code" value={code} onChange={setCode} autoComplete="one-time-code" />
        <button className="btn btn-primary" type="submit">Continue</button>
      </form>
    </main>
  );
}

export function JoinForm() {
  const params = useSearchParams();
  const [token] = useState(params.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    const result = await postJson("/api/auth/join", { token, password });
    if (!result.ok) {
      setError(result.payload.message ?? "The invitation could not be accepted.");
      return;
    }
    window.location.assign("/app");
  }

  return (
    <main id="content" className="landing">
      <h1>Join the business</h1>
      <p>Choose a password of at least 15 characters. This does not send email.</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Field id="join-password" label="Password" value={password} onChange={setPassword} type="password" autoComplete="new-password" />
        <button className="btn btn-primary" type="submit">Join</button>
      </form>
    </main>
  );
}

export function PublicLeadForm({ publicId }: { publicId: string }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [service, setService] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [brand, setBrand] = useState<string | null>(null);
  useEffect(() => {
    void fetch(`/api/public/forms/${publicId}/brand`).then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { label?: string | null };
      setBrand(typeof body.label === "string" && body.label.trim() ? body.label.trim() : null);
    }).catch(() => undefined);
  }, [publicId]);

  async function submit() {
    setError("");
    const response = await fetch(`/api/public/forms/${publicId}/leads`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, contact, service, description, website }),
    });
    const payload = (await response.json().catch(() => ({}))) as Payload;
    if (!response.ok) {
      setError(payload.message ?? "The inquiry was not saved.");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <main id="content" className="landing">
        <h1>Inquiry received</h1>
        <p>The business can see this inquiry. This form does not send a text or email.</p>
      </main>
    );
  }

  return (
    <main id="content" className="landing">
      <h1>{brand ? `Tell ${brand} what you need` : "Tell the business what you need"}</h1>
      <p>This saves an inquiry for the business. It does not send a text or email.</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        <Field id="public-name" label="Your name" value={name} onChange={setName} autoComplete="name" />
        <Field id="public-contact" label="Phone or email" value={contact} onChange={setContact} autoComplete="off" />
        <Field id="public-service" label="What do you need?" value={service} onChange={setService} autoComplete="off" />
        <div className="field">
          <label htmlFor="public-note">Details (optional)</label>
          <textarea id="public-note" value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <button className="btn btn-primary" type="submit">Send inquiry</button>
      </form>
    </main>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
