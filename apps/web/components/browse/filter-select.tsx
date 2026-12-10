"use client";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Base UI has no empty-string item, so "no filter" needs a sentinel value. */
const ANY = "__any";

export type Option = { value: string; label: string };

type FilterSelectProps = {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  anyLabel?: string;
  disabled?: boolean;
};

export function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
  anyLabel = "Any",
  disabled,
}: FilterSelectProps) {
  const items = { [ANY]: anyLabel, ...Object.fromEntries(options.map((o) => [o.value, o.label])) };

  return (
    <div className="grid gap-1.5">
      <Label
        htmlFor={id}
        className="text-sm font-semibold text-ink"
      >
        {label}
      </Label>
      <Select
        items={items}
        value={value || ANY}
        onValueChange={(next) => onChange(next === ANY ? "" : String(next))}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          size="sm"
          className={cn(
            "w-full bg-page data-[size=sm]:h-10",
            value && "border-marker bg-marker/15",
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{anyLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
