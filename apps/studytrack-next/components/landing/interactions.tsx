"use client";

import Link from "next/link";
import Lenis from "lenis";
import { Check, Menu, Play, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Brand } from "@/components/shared/brand";
import { LegacyAssets } from "@/components/shared/legacy-assets";

const OpenDemo = createContext(() => {});
const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeMotion(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function useMotion() {
  return useSyncExternalStore(subscribeMotion, () =>
    "IntersectionObserver" in window && !window.matchMedia(motionQuery).matches, () => false);
}

export function Reveal({ tag: Tag = "div", className = "", href, id, label, children }: {
  tag?: "div" | "article" | "section"; className?: string; href?: string;
  id?: string; label?: string; children: ReactNode;
}) {
  const element = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const motion = useMotion();
  useEffect(() => {
    const target = element.current;
    if (!target || !motion) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: .08 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [motion]);
  const styles = `${className} reveal${visible ? " visible" : ""}`.trim();
  if (href) return <Link ref={(node) => { element.current = node; }} href={href} className={styles} aria-label={label}>{children}</Link>;
  return <Tag id={id} ref={(node) => { element.current = node; }} className={styles}>{children}</Tag>;
}

export function DemoTrigger() {
  const open = useContext(OpenDemo);
  return (
    <button className="btn btn-glass" type="button" data-demo onClick={open}>
      <Play className="landing-icon" aria-hidden="true" focusable="false" />
      See how it works
    </button>
  );
}

export function LandingInteractions({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const landing = useRef<HTMLDivElement>(null);
  const reducedMotion = useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => true);
  const motion = useMotion();
  useEffect(() => {
    const root = landing.current;
    if (!root || reducedMotion) return;

    const scroll = new Lenis({
      eventsTarget: root,
      autoRaf: true,
      lerp: 0.16,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      virtualScroll: ({ event, deltaX, deltaY }) => {
        if (dialog.current?.open || (event.type === "wheel" && Math.abs(deltaX) > Math.abs(deltaY))) {
          scroll.reset();
          return false;
        }
        return true;
      },
    });

    // Leave fragment navigation, focus and history to the browser.
    function cancelInertia() { scroll.reset(); }
    const listeners = new AbortController();
    const capture = { capture: true, signal: listeners.signal };
    root.addEventListener("click", cancelInertia, capture);
    window.addEventListener("keydown", cancelInertia, capture);
    window.addEventListener("popstate", cancelInertia, capture);
    return () => {
      listeners.abort();
      scroll.destroy();
    };
  }, [reducedMotion]);

  return (
    <OpenDemo.Provider value={() => dialog.current?.showModal()}>
      <div ref={landing} className={`legacy-app landing-page${motion ? " js-motion" : ""}`}>
        <LegacyAssets workspace />
        <header className="site-header">
          <Brand />
          <nav id="landing-navigation" aria-label="Main navigation" className={`main-nav${menu ? " open" : ""}`}>
            {[["platform", "The platform"], ["features", "Features"], ["how-it-works", "How it works"], ["faq", "FAQs"]].map(([id, title]) =>
              <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{title}</a>)}
          </nav>
          <div className="header-actions"><Link href="/dashboard" className="login-link">Open dashboard</Link>
            <Link href="/planner" className="btn btn-small btn-outline">Start planning</Link>
            <button type="button" className="menu-toggle" aria-label="Toggle navigation" aria-controls="landing-navigation" aria-expanded={menu}
              onClick={() => setMenu(!menu)}>
              <Menu className="landing-icon" aria-hidden="true" focusable="false" />
            </button>
          </div>
        </header>
        {children}
        <dialog ref={dialog} data-lenis-prevent id="demo-dialog" aria-labelledby="demo-title" onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
        }}>
          <button type="button" className="dialog-close" aria-label="Close demo" onClick={() => dialog.current?.close()}>
            <X className="landing-icon" aria-hidden="true" focusable="false" />
          </button>
          <span className="eyebrow">MEET YOUR STUDY SPACE</span><h2 id="demo-title">One assignment.<br /><em>A few doable steps.</em></h2>
          <div className="landing-task-list">
            <div>
              <span className="task-check checked" role="img" aria-label="Completed">
                <Check className="landing-icon" aria-hidden="true" focusable="false" />
              </span>
              <span>Add your assignment<small>Subject, type, and deadline</small></span>
            </div>
            <div>
              <span className="task-check checked" role="img" aria-label="Completed">
                <Check className="landing-icon" aria-hidden="true" focusable="false" />
              </span>
              <span>Create your study plan<small>Small steps across the time you have</small></span>
            </div>
            <div>
              <span className="task-check" role="img" aria-label="Pending" />
              <span>Focus on your next step<small>A flexible timer and visible progress</small></span>
            </div>
          </div>
          <p>Try the sample workspace, then add your own assignment to see it in action.</p>
          <Link className="btn btn-white" href="/planner">Open the study planner</Link>
        </dialog>
      </div>
    </OpenDemo.Provider>
  );
}
