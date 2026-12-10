"use client";

import { useEffect, useState } from "react";

export function PwaClient() {
  const [offline, setOffline] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!window.navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    void navigator.serviceWorker.register("/sw.js").then((registration) => {
      if (!active) return;
      if (registration.waiting && navigator.serviceWorker.controller) setUpdateReady(true);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) setUpdateReady(true);
        });
      });
    }).catch(() => {
      /* Install remains optional when registration is unavailable. */
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {offline ? <p className="offline-banner" role="status">You&apos;re offline. Reconnect to save changes.</p> : null}
      {updateReady ? (
        <p className="update-banner" role="status">
          A new version is ready. Refresh after you have saved your work.
          <button type="button" className="btn" onClick={() => window.location.reload()}>Refresh</button>
        </p>
      ) : null}
    </>
  );
}
