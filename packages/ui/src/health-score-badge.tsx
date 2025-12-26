"use client";

import { cn } from "./utils";

interface HealthScoreBadgeProps {
  score: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const HealthScoreBadge = ({
  score,
  size = "md",
  className,
}: HealthScoreBadgeProps) => {
  const getColor = (s: number) => {
    if (s >= 80) return "text-green-600 bg-green-100";
    if (s >= 60) return "text-yellow-600 bg-yellow-100";
    if (s >= 40) return "text-orange-600 bg-orange-100";
    return "text-red-600 bg-red-100";
  };

  const sizes = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
    lg: "text-base px-3 py-1.5",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center font-semibold rounded-full",
        getColor(score),
        sizes[size],
        className
      )}
    >
      {score}
    </span>
  );
};
