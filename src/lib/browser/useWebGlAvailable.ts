"use client";

import { useEffect, useState } from "react";

export function useWebGlAvailable(enabled = true) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const canvas = document.createElement("canvas");
    try {
      const context = canvas.getContext("webgl2");
      setAvailable(Boolean(context));
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setAvailable(false);
    }
  }, [enabled]);

  return enabled && available;
}
