import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import NumberFlow from "@number-flow/react";
import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trackCampaignAction } from "@/scripts/campaign-measurement";
import { riverMedia } from "@/lib/river";
import { calculateExample, exampleMarginTarget as target, exampleRequestCost, money } from "@/scripts/demo";

const RiverField = lazy(() => import("@/components/RiverField"));

const stages = [
  { id: "launch", name: "Launch", users: 200, requests: 30 },
  { id: "growing", name: "Growing", users: 1000, requests: 60 },
  { id: "scale", name: "At scale", users: 10000, requests: 120 },
];
const startPrice = 20;
const priceRange = { min: 5, max: 100 };

const usd = (value: number) => money(value, Number.isInteger(value) ? 0 : 2);
const pct = { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
const dollars = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;

export default function Calculator() {
  const id = `calculator-${useId().replace(/[^\w-]/g, "")}`;
  const verdictRef = useRef<HTMLDivElement>(null);
  const [stageId, setStageId] = useState("growing");
  const [price, setPrice] = useState(startPrice);
  const [animated, setAnimated] = useState(false);
  useEffect(() => setAnimated(matchMedia(riverMedia).matches), []);
  const stage = stages.find((item) => item.id === stageId)!;
  const result = calculateExample({ users: stage.users, requests: stage.requests, price });
  const margin = result.candidate.margin;
  const fixPrice = Math.ceil(result.minimumPrice);

  function update(nextStage: string, nextPrice: number) {
    setStageId(nextStage);
    setPrice(nextPrice);
    trackCampaignAction("demo_started");
    trackCampaignAction("comparison_completed");
  }

  const [lead, body] = result.passes
    ? ["Ship it.", `Research adds ${money(result.addedCost)} a month and stays above your ${target}% target.`]
    : margin < 0
      ? ["This loses money.", `Each user costs ${money(result.candidate.unitCost, 2)} and pays ${usd(price)}. Charging ${usd(fixPrice)} would reach your ${target}% target.`]
      : ["Reprice it.", `Research adds ${money(result.addedCost)} a month. Charging ${usd(fixPrice)} per user would bring you back to ${target}%.`];

  const options = [
    { key: "today", name: "Today", detail: "Basic answers at $0.01 each", rate: exampleRequestCost.baseline, ...result.baseline },
    { key: "research", name: "With research", detail: "Web research at $0.08 each", rate: exampleRequestCost.candidate, ...result.candidate },
  ];
  const priceText = usd(price);

  return (
    <div>
      <div className="grid gap-8 shell-expanded:grid-cols-2 shell-expanded:items-start shell-large:gap-16">
        <div className="flex flex-col gap-4">
          <RadioGroup
            aria-label="Product stage"
            value={stageId}
            onValueChange={(next) => update(next as string, startPrice)}
            className="grid grid-cols-3 gap-1 rounded-xl bg-foreground/6 p-1"
          >
            {stages.map((item) => (
              <Radio.Root
                key={item.id}
                value={item.id}
                className="flex min-h-14 cursor-pointer flex-col justify-center rounded-lg px-3 py-2 text-left transition-colors duration-(--duration-fast) hover:bg-background/60 focus-visible:outline-2 focus-visible:outline-ring data-checked:bg-background data-checked:shadow-sm"
              >
                <span className="text-label-emphasized">{item.name}</span>
                <span className="text-caption text-muted-foreground tabular">{item.users.toLocaleString("en-US")} users</span>
              </Radio.Root>
            ))}
          </RadioGroup>
          <p className="text-reading text-muted-foreground tabular">
            Each of the {stage.users.toLocaleString("en-US")} users makes {stage.requests} requests and pays{" "}
            <NumberFieldPrimitive.Root
              render={<span />}
              className="inline-block align-baseline"
              value={price}
              min={priceRange.min}
              max={priceRange.max}
              step={1}
              locale="en-US"
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 }}
              onValueChange={(next) => {
                if (next !== null && next >= priceRange.min && next <= priceRange.max) update(stageId, next);
              }}
            >
              <NumberFieldPrimitive.Input
                aria-label="Price per user each month"
                aria-describedby={`${id}-range`}
                style={{ width: `calc(${priceText.length}ch + 0.75rem)` }}
                className="min-h-8 rounded-sm border-b-2 border-dashed border-input bg-background px-1.5 text-center font-semibold text-foreground tabular transition-colors duration-(--duration-fast) hover:border-foreground focus-visible:border-solid focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            </NumberFieldPrimitive.Root>{" "}
            a month.
            <span id={`${id}-range`} hidden>Enter a price from ${priceRange.min} to ${priceRange.max}.</span>
          </p>
        </div>

        <div ref={verdictRef} tabIndex={-1} className="flex flex-col gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <p className="text-2xl font-medium text-balance">
            <span role="status" className={result.passes ? "text-success" : "text-destructive"}>{lead}</span>{" "}
            Operating margin is{" "}
            <NumberFlow value={margin / 100} locales="en-US" format={pct} className="tabular" />.
          </p>
          <p className="max-w-prose text-reading text-muted-foreground tabular">{body}</p>
          {!result.passes && (
            <Button
              className="mt-2 self-start"
              onClick={() => {
                update(stageId, fixPrice);
                requestAnimationFrame(() => verdictRef.current?.focus({ preventScroll: true }));
              }}
            >
              Raise price to {usd(fixPrice)}
            </Button>
          )}
        </div>
      </div>

      <div className="@container relative mt-8 overflow-hidden rounded-2xl bg-foreground p-3 shell-medium:p-6 shell-expanded:mt-10">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <img src="/images/river-fallback.jpg" alt="" width="1280" height="720" loading="lazy" className="absolute inset-0 size-full object-cover" />
          {animated && <Suspense fallback={null}><RiverField rotation={-20} /></Suspense>}
          <svg className="absolute inset-0 size-full opacity-30 mix-blend-overlay" xmlns="http://www.w3.org/2000/svg">
            <filter id={`${id}-grain`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#${id}-grain)`} />
          </svg>
        </div>
        <div className="relative grid gap-3 @2xl:grid-cols-2 @2xl:gap-4">
          {options.map((option) => {
            const focal = option.key === "research";
            const meets = option.margin >= target;
            const ai = stage.users * stage.requests * option.rate;
            const kept = result.revenue - option.cost;
            const rows = [
              { label: "Revenue", value: money(result.revenue) },
              { label: "Overhead and other costs", value: `−${money(option.cost - ai)}` },
              { label: `${focal ? "Web research" : "Basic answers"} at ${money(option.rate, 2)}`, value: `−${money(ai)}`, changed: focal },
            ];
            return (
              <article key={option.key} className={cn("flex min-w-0 flex-col gap-4 rounded-xl bg-card p-5 text-card-foreground @2xl:p-6", focal ? "shadow-xl" : "shadow-md")}>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold">{option.name}</h3>
                    <span className={cn("rounded-sm px-2 py-0.5 text-label", !meets ? "bg-destructive text-destructive-foreground" : focal ? "bg-brand text-brand-foreground" : "bg-secondary text-secondary-foreground")}>
                      {meets ? `Meets ${target}%` : `Below ${target}%`}
                    </span>
                  </div>
                  <p className="text-body text-muted-foreground">{option.detail}</p>
                </div>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className={cn("text-section", !meets && "text-destructive")}>
                    <NumberFlow value={option.margin / 100} locales="en-US" format={pct} className="tabular" />
                  </span>
                  <span className="text-body text-muted-foreground">operating margin</span>
                </p>
                <dl className="flex flex-col text-body">
                  {rows.map((row) => (
                    <div key={row.label} className="flex justify-between gap-4 border-t py-2">
                      <dt className={row.changed ? "font-semibold" : "text-muted-foreground"}>{row.label}</dt>
                      <dd className={cn("text-right tabular", row.changed && "font-semibold")}>{row.value}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4 border-t border-foreground pt-2 font-semibold">
                    <dt>{kept >= 0 ? "You keep each month" : "You lose each month"}</dt>
                    <dd className="text-right"><NumberFlow value={Math.abs(kept)} locales="en-US" format={dollars} className="tabular" /></dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
