"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RecurrenceRule } from "@/lib/utils/recurrence";

interface RecurrencePickerProps {
  value: RecurrenceRule | null;
  onChange: (rule: RecurrenceRule | null) => void;
}

type Preset = "none" | "daily" | "weekly" | "monthly" | "yearly" | "custom";

function ruleToPreset(rule: RecurrenceRule | null): Preset {
  if (!rule) return "none";
  if (rule.interval === 1 && !rule.until && !rule.count) {
    return rule.frequency;
  }
  return "custom";
}

export function RecurrencePicker({ value, onChange }: RecurrencePickerProps) {
  const [preset, setPreset] = useState<Preset>(ruleToPreset(value));
  const [frequency, setFrequency] = useState(value?.frequency ?? "weekly");
  const [interval, setInterval] = useState(value?.interval ?? 1);
  const [until, setUntil] = useState(value?.until ?? "");

  const handlePresetChange = (newPreset: Preset) => {
    setPreset(newPreset);
    if (newPreset === "none") {
      onChange(null);
    } else if (newPreset === "custom") {
      onChange({ frequency, interval, until: until || undefined });
    } else {
      const freq = newPreset as RecurrenceRule["frequency"];
      setFrequency(freq);
      setInterval(1);
      onChange({ frequency: freq, interval: 1 });
    }
  };

  const handleCustomChange = (
    newFreq: RecurrenceRule["frequency"],
    newInterval: number,
    newUntil: string
  ) => {
    setFrequency(newFreq);
    setInterval(newInterval);
    setUntil(newUntil);
    onChange({
      frequency: newFreq,
      interval: Math.max(1, newInterval),
      until: newUntil || undefined,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Label>Repeat</Label>
      <Select value={preset} onValueChange={(v) => handlePresetChange(v as Preset)}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Does not repeat</SelectItem>
          <SelectItem value="daily">Daily</SelectItem>
          <SelectItem value="weekly">Weekly</SelectItem>
          <SelectItem value="monthly">Monthly</SelectItem>
          <SelectItem value="yearly">Yearly</SelectItem>
          <SelectItem value="custom">Custom...</SelectItem>
        </SelectContent>
      </Select>

      {preset === "custom" && (
        <div className="flex flex-col gap-3 pl-2 border-l-2 border-primary/20">
          <div className="flex items-center gap-2">
            <Label className="text-xs whitespace-nowrap">Every</Label>
            <Input
              type="number"
              min={1}
              max={99}
              value={interval}
              onChange={(e) =>
                handleCustomChange(frequency, parseInt(e.target.value) || 1, until)
              }
              className="w-16 h-8 text-sm"
            />
            <Select
              value={frequency}
              onValueChange={(v) =>
                handleCustomChange(v as RecurrenceRule["frequency"], interval, until)
              }
            >
              <SelectTrigger className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">day(s)</SelectItem>
                <SelectItem value="weekly">week(s)</SelectItem>
                <SelectItem value="monthly">month(s)</SelectItem>
                <SelectItem value="yearly">year(s)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">Until (optional)</Label>
            <Input
              type="date"
              value={until ? until.split("T")[0] : ""}
              onChange={(e) =>
                handleCustomChange(
                  frequency,
                  interval,
                  e.target.value ? `${e.target.value}T23:59:59` : ""
                )
              }
              className="h-8 text-sm"
            />
          </div>
        </div>
      )}
    </div>
  );
}
