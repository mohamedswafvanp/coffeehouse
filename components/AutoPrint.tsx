"use client";

import { useEffect } from "react";

export function AutoPrint() {
  useEffect(() => {
    const timer = window.setTimeout(() => window.print(), 350);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded bg-black px-3 py-1.5 font-bold text-white"
    >
      Print again
    </button>
  );
}
