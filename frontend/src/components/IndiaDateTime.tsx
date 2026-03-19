"use client";

import { useEffect, useState } from "react";

function formatIndiaDate(now: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(now);
}

function formatIndiaTime(now: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(now);
}

export function IndiaDateTime() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-right">
      <p className="text-[10px] uppercase tracking-[0.26em] text-slate-400">India Time</p>
      <p className="mt-1 text-sm font-semibold text-white">{formatIndiaDate(now)}</p>
      <p className="mt-1 font-mono text-xs text-sky-300">{formatIndiaTime(now)} IST</p>
    </div>
  );
}
