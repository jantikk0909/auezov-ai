"use client";

import { isVisitor } from "@/lib/browser/visitor";
import { useEffect, useState } from "react";

export function useShareOrigin() {
  const [origin, setOrigin] = useState("");
  const [localOnly, setLocalOnly] = useState(false);

  useEffect(() => {
    const current = new URL(window.location.href);
    if (isVisitor) {
      setOrigin(current.origin);
      return;
    }
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(current.hostname);
    const configured = process.env.NEXT_PUBLIC_APP_URL;

    if (configured) {
      try {
        const url = new URL(configured);
        if (["http:", "https:"].includes(url.protocol) && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
          setOrigin(url.origin);
          return;
        }
      } catch {
        // Fall back to the address serving this page.
      }
    }

    if (!isLoopback) {
      setOrigin(current.origin);
      return;
    }

    let cancelled = false;
    async function resolveOrigin() {
      let networkOrigin: string | null = null;
      try {
        const response = await fetch("/api/qr/origin", { cache: "no-store" });
        if (response.ok) networkOrigin = (await response.json()).origin;
      } catch {
        // The same-device QR is still available when the network lookup fails.
      }

      if (!cancelled) {
        setOrigin(networkOrigin || current.origin);
        setLocalOnly(!networkOrigin);
      }
    }
    void resolveOrigin();
    return () => { cancelled = true; };
  }, []);

  return { origin, localOnly };
}
