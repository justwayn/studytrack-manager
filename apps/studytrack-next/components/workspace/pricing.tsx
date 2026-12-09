"use client";

import Link from "next/link";
import { useState } from "react";
import { Brand } from "@/components/shared/brand";
import { amounts, yearlySavingsPercent, type BillingCurrency } from "@/domain/billing/catalog";
import { planLimits, type Plan } from "@/domain/study/schema";

const plans = [
  { id: "free", label: "FREE", name: "Start small", tagline: "Everything needed to begin building a calmer study rhythm.",
    benefits: ["Up to 10 active assignments", "Core planner and editable checklists", "15, 25, and 50-minute focus timer", "Deadline and progress tracking", "Account sync across your local sessions"] },
  { id: "pro", label: "MOST POPULAR · PRO", name: "More momentum", tagline: "For students who want more room, structure, and insight.",
    benefits: ["Up to 100 active assignments", "All five built-in assignment templates", "Checklist completion and weekly focus insights", "Up to 1,000 saved focus sessions"] },
  { id: "ultra", label: "ULTRA · POWER USERS", name: "Full focus", tagline: "For heavy course loads, ambitious goals, and a complete study system.",
    benefits: ["Everything in Pro", "Up to 500 active assignments", "Up to 5,000 saved focus sessions", "Active workload breakdown by subject", "Upcoming deadline load for the next three days"] },
] as const;

function formatPrice(amount: number, currency: BillingCurrency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: currency.toUpperCase(), currencyDisplay: "narrowSymbol",
    minimumFractionDigits: currency === "usd" || amount % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

export function Pricing({ current, activeAssignments, csrf, enabled, linked, open, notice }: {
  current: Plan; activeAssignments: number | null; csrf: string; enabled: boolean; linked: boolean; open: boolean; notice: string | null;
}) {
  const [submitting, setSubmitting] = useState<Plan | null>(null);
  const [annual, setAnnual] = useState(false);
  const [currency, setCurrency] = useState<BillingCurrency>("php");
  return (
    <div className="pricing-page"><div className="pricing-shell">
      <header className="pricing-top"><Brand home="/dashboard" /><Link className="btn btn-outline btn-small" href="/dashboard">Dashboard</Link></header>
      <main>
        <section className="pricing-head"><span className="eyebrow">YOUR STUDY SPACE, YOUR WAY</span><h1>Choose your <em>pace.</em></h1>
          <p>Simple plans for turning academic pressure into steady progress.</p>
          {notice && <p className="saved" role="status">{notice}</p>}
          <div className="billing">
            <button type="button" className={!annual ? "active" : undefined} data-period="monthly" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
            <button type="button" className={annual ? "active" : undefined} data-period="yearly" aria-pressed={annual} onClick={() => setAnnual(true)}>Yearly <small>save {yearlySavingsPercent}%</small></button>
          </div>
          <div className="currency"><label htmlFor="currency">Show prices in</label><select id="currency" value={currency} onChange={(event) => setCurrency(event.target.value === "usd" ? "usd" : "php")}>
            <option value="php">₱ Philippine peso</option><option value="usd">$ US dollar</option>
          </select></div>
          <p className="pricing-note" id="pricing-note">{enabled
            ? "Payments use Stripe Checkout. The selected currency must be available on the configured Stripe price."
            : "Stripe checkout is unavailable in this environment."}</p>
        </section>
        <div className="pricing-grid">{plans.map((plan) => {
          const price = plan.id === "free" ? null : amounts[plan.id][currency];
          return (
            <article key={plan.id} className={plan.id === "pro" ? "price-card featured" : "price-card"}>
              <span className="eyebrow">{plan.label}</span><h2>{plan.name}</h2><p className="tagline">{plan.tagline}</p>
              <div className="price">{price ? <>{formatPrice(annual ? price.yearly : price.monthly, currency)}<small>/{annual ? "year" : "month"}</small></> : "Free"}</div>
              <div className="price-alt">{!price ? "No credit card required" : annual
                ? `or ${formatPrice(Math.round(price.yearly / 12), currency)}/month equivalent`
                : `or ${formatPrice(price.yearly, currency)}/year · save ${yearlySavingsPercent}%`}</div>
              <div className="benefits">{plan.benefits.map((benefit) => <div key={benefit}>{benefit}</div>)}</div>
              {current === plan.id && activeAssignments !== null && (
                <p className="price-alt">{activeAssignments} of {planLimits[current].tasks} active assignment slots used</p>
              )}
              <form method="post" action="/billing/checkout" onSubmit={(event) => {
                if (submitting) event.preventDefault();
                else setSubmitting(plan.id);
              }}>
                <input type="hidden" name="csrf" value={csrf} />
                <input type="hidden" name="plan" value={plan.id} />
                <input type="hidden" name="period" value={annual ? "yearly" : "monthly"} />
                <input type="hidden" name="currency" value={currency} />
                <button type="submit" disabled={!enabled || (current === plan.id && plan.id !== "free") || submitting !== null}
                  className={`btn ${plan.id === "pro" ? "btn-white" : "btn-outline"}`} aria-describedby="pricing-note">
                  {submitting === plan.id ? (plan.id === "free" ? "Saving…" : "Opening Stripe…")
                    : current === plan.id ? "Current plan" : `Choose ${plan.id[0].toUpperCase() + plan.id.slice(1)}`}
                </button>
              </form>
            </article>
          );
        })}</div>
        {enabled && linked && <div className="billing">
          {open && <form method="post" action="/billing/cancel">
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit">Close open checkout</button>
          </form>}
          <form method="post" action="/billing/reconcile">
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit">Refresh billing status</button>
          </form>
        </div>}
      </main>
    </div></div>
  );
}
