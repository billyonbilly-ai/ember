"use client";

import { useEffect } from "react";

/**
 * Registers the hand-written service worker (public/sw.js) in production.
 * Registration waits for the window `load` event so it never competes with
 * the first paint. Renders nothing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch((err: unknown) => {
          console.warn("[Ember] service worker registration failed", err);
        });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}

export default ServiceWorkerRegister;
