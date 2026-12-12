import { useSyncExternalStore } from "react";
import { APP_TZ, hourIn } from "./dates";

/**
 * Current local hour (Africa/Lagos), refreshed every minute.
 * Returns null on the server and during hydration so prerendering never reads the clock.
 */
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

export function useHour(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => hourIn(new Date(), APP_TZ),
    () => null,
  );
}
