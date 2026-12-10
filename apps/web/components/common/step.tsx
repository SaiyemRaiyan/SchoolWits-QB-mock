import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

type StepProps = {
  number?: number;
  title: string;
  hint?: string;
  /** Done steps show a tick in place of their number. */
  done?: boolean;
  children: React.ReactNode;
};

/** One numbered stage of a workflow. The number becomes a tick when finished,
    which is what lets the page read as progress rather than a long form. */
export function Step({ number, title, hint, done, children }: StepProps) {
  return (
    <section className="grid gap-4 rounded-[16px] border border-line bg-page p-5 text-ink">
      <div className="flex items-start gap-3">
        {number && (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors",
              done ? "bg-ok text-page" : "bg-brand-tint text-brand",
            )}
          >
            {done ? <Check className="size-4" /> : number}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-lg leading-8 font-semibold">{title}</h2>
          {hint && <p className="text-[15px] text-ink-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
