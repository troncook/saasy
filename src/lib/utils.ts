import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Framework, RequirementStatus } from "@prisma/client";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(input?: string | Date | null) {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function poamDaysRemaining(start?: string | Date | null) {
  if (!start) return { days: 180, overdue: false };
  const startDate = typeof start === "string" ? new Date(start) : start;
  const end = new Date(startDate.getTime() + 180 * 24 * 60 * 60 * 1000);
  const days = Math.max(0, Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  return { days, overdue: days === 0 };
}

export function computeScore(framework: Framework, statuses: RequirementStatus[]) {
  const total = statuses.length;
  if (total === 0) return 0;
  const met = statuses.filter((s) => s === RequirementStatus.MET).length;
  if (framework === Framework.CMMC_L2) {
    return Math.round((met / total) * 110);
  }
  return Math.round((met / total) * 100);
}

