"use client";

export default function DemoError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert">
      <h1>This page could not be shown</h1>
      <p>The local demo hit a problem. Fictional data already stored in this browser is still there.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
