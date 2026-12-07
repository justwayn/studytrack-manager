"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export function PageEntrance() {
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    const backdrop = window.setTimeout(() => setVisible(false), 1800);
    const scroll = window.setTimeout(() => setLocked(false), 3000);
    const listeners = new AbortController();
    function clearEntrance() {
      window.clearTimeout(backdrop);
      window.clearTimeout(scroll);
      listeners.abort();
    }
    function dismiss() {
      clearEntrance();
      setVisible(false);
      setLocked(false);
    }
    for (const type of ["pointerdown", "keydown", "wheel"]) {
      window.addEventListener(type, dismiss, { capture: true, passive: true, signal: listeners.signal });
    }
    return clearEntrance;
  }, []);
  return (
    <>
      {locked && <div className="entrance-lock" hidden />}
      {visible && <div className="page-loader" aria-hidden="true"><div className="page-loader-card">
        <Image src="/assets/studytrack-logo.png" alt="" width={54} height={54} unoptimized />
        <span>StudyTrack Manager</span><div className="page-loader-track"><i /></div>
      </div></div>}
    </>
  );
}
