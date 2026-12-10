"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="content" className="landing">
      <h1>The workspace hit a problem</h1>
      <p>Saved inquiries stay in the local database. Refresh and try the action again.</p>
      <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
    </main>
  );
}
