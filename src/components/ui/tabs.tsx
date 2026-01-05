import * as React from "react";
import { cn } from "@/lib/utils";

type Tab = { id: string; label: string };

interface TabsProps {
  tabs: Tab[];
  active: string;
  onChange?: (id: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange?.(tab.id)}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium",
            active === tab.id ? "bg-primary text-primary-foreground shadow" : "bg-muted text-foreground hover:bg-muted/80",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

