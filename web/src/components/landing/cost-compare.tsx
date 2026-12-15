"use client";

import clsx from "clsx";
import { useState } from "react";
import { MODELS, monthlyCost, planFor } from "@/lib/skydive";

const dollars = (amount: number) => (amount < 10 ? `$${amount.toFixed(2)}` : `$${Math.round(amount)}`);

/** Pick a model and the hours: what a month costs, beside the Skydive plan with that many hours. It also says when that plan is the cheaper one. */
export function CostCompare() {
  const [model, setModel] = useState(MODELS[0]);
  const [hours, setHours] = useState(2);
  const plan = planFor(hours);
  const cost = monthlyCost(model, hours);
  const most = Math.max(cost, plan.price);

  return (
    <div className="lit mx-auto mt-10 max-w-3xl rounded-[20px] bg-surface p-5 ring-1 ring-black/[0.07] sm:p-8 dark:ring-white/[0.08]">
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-10">
        <fieldset>
          <legend className="text-sm text-muted-foreground">Model</legend>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {MODELS.map((each) => (
              <button
                key={each.name}
                type="button"
                aria-pressed={each === model}
                onClick={() => setModel(each)}
                className={clsx("rounded-full px-3 py-1.5 font-mono text-[12px] transition-colors", each === model ? "bg-ink text-ink-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
              >
                {each.name}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="flex justify-between text-sm text-muted-foreground">
            Hours of work a week <span className="font-medium text-foreground tabular-nums">{hours}</span>
          </span>
          <input type="range" min={0.5} max={10} step={0.5} value={hours} onChange={(event) => setHours(Number(event.target.value))} className="mt-4 w-full accent-primary" />
        </label>
      </div>

      <div aria-live="polite" className="mt-8 space-y-5">
        <Bar name="opendive" about={`${model.name}, as used`} amount={`about ${dollars(cost)}`} part={cost / most} ours />
        <Bar name="Skydive" about={`ChatGPT ${plan.name}, ${plan.hours} hours a week`} amount={dollars(plan.price)} part={plan.price / most} />
        <p className="border-t pt-5 text-sm">
          {cost < plan.price ? `About ${dollars(plan.price - cost)} less a month.` : "Here Skydive's plan costs less. Pick a smaller model, or pick Skydive."}
        </p>
      </div>
    </div>
  );
}

function Bar({ name, about, amount, part, ours = false }: { name: string; about: string; amount: string; part: number; ours?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-medium">
          {name} <span className="block text-[13px] font-normal text-muted-foreground sm:ml-1.5 sm:inline">{about}</span>
        </p>
        <p className="shrink-0 text-[15px] tabular-nums">
          {amount} <span className="text-[13px] text-muted-foreground">/ month</span>
        </p>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
        <div className={clsx("h-full rounded-full transition-[width] duration-500 ease-land", ours ? "bg-primary" : "bg-ink-quiet")} style={{ width: `${Math.max(part * 100, 1)}%` }} />
      </div>
    </div>
  );
}
