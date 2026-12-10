"use client";

import { useEffect, useState } from "react";

/**
 * Provides a live-synchronized timestamp (in ms) that updates on an interval,
 * keeping relative timestamps and the EAT header clock automatically synced.
 * Returns null before hydration to avoid SSR/client hydration mismatches.
 */
export function useLiveNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setNow(Date.now());
    });
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, intervalMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return now;
}
