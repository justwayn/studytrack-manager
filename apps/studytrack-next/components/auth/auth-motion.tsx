"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";

const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
const reducedMotion = "(prefers-reduced-motion: reduce)";

function animateView(view: Element, frames: Keyframe[]) {
  const preference = window.matchMedia(reducedMotion);
  if (preference.matches || !view.animate) return;
  view.getAnimations().forEach((animation) => animation.cancel());
  const animation = view.animate(frames, { duration: 240, easing });
  const cancel = () => animation.cancel();
  const cleanup = () => preference.removeEventListener("change", cancel);
  preference.addEventListener("change", cancel);
  void animation.finished.then(cleanup, cleanup);
  return animation;
}

export function AuthCard({ brand, children }: { brand: ReactNode; children: ReactNode }) {
  const card = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = card.current;
    const body = content.current;
    if (!panel || !body || typeof ResizeObserver === "undefined" || !panel.animate) return;

    const preference = window.matchMedia(reducedMotion);
    let previousHeight = panel.offsetHeight;
    let resize: Animation | undefined;
    const stopResize = () => resize?.cancel();
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(panel);
      const height = body.offsetHeight + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      const from = resize?.playState === "running" ? panel.offsetHeight : previousHeight;
      if (Math.abs(height - previousHeight) < 1) return;
      previousHeight = height;
      stopResize();
      if (preference.matches || Math.abs(height - from) < 1) return;
      resize = panel.animate([{ height: `${from}px` }, { height: `${height}px` }], { duration: 300, easing });
    });
    observer.observe(body);
    preference.addEventListener("change", stopResize);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", stopResize);
      stopResize();
    };
  }, []);

  return (
    <main className="auth-card auth-panel" ref={card}>
      <div className="auth-card-content" ref={content}>
        {brand}
        {children}
      </div>
    </main>
  );
}

export function AuthView({ mode, children }: { mode: string; children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const previous = useRef(mode);

  useLayoutEffect(() => {
    const node = view.current;
    if (!node || previous.current === mode) return;
    const backward = mode === "login" || (mode === "forgot" && previous.current === "reset");
    previous.current = mode;
    node.querySelector("h1")?.focus({ preventScroll: true });
    const offset = window.matchMedia("(max-width: 520px)").matches ? 4 : 8;
    const animation = animateView(node, [
      { opacity: 0, translate: `0 ${backward ? -offset : offset}px` },
      { opacity: 1, translate: "0 0" },
    ]);
    return () => animation?.cancel();
  }, [mode]);

  return <div className="auth-view" ref={view}>{children}</div>;
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  const link = useRef<HTMLAnchorElement>(null);
  return (
    <Link href={href} ref={link} onNavigate={() => {
      const view = link.current?.closest(".auth-view");
      if (!view) return;
      // Navigation starts immediately. If it is slow, the current form remains readable and usable.
      const offset = href.endsWith("=login") ? 4 : -4;
      animateView(view, [
        { opacity: 1, translate: "0 0" },
        { opacity: .7, translate: `0 ${offset}px`, offset: .65 },
        { opacity: 1, translate: "0 0" },
      ]);
    }}>{children}</Link>
  );
}
