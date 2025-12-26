"use client";

import { cn } from "./utils";

interface RiskIndicatorProps {
  level: "low" | "mild" | "moderate" | "high" | "critical";
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export const RiskIndicator = ({
  level,
  showLabel = true,
  size = "md",
  className,
}: RiskIndicatorProps) => {
  const config = {
    low: { color: "bg-green-500", label: "Healthy" },
    mild: { color: "bg-yellow-500", label: "Minor Concern" },
    moderate: { color: "bg-orange-500", label: "Needs Attention" },
    high: { color: "bg-red-500", label: "Urgent" },
    critical: { color: "bg-red-600", label: "Emergency" },
  };

  const sizes = {
    sm: "h-2 w-2",
    md: "h-3 w-3",
  };

  const { color, label } = config[level];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className={cn("rounded-full", color, sizes[size])} />
      {showLabel && <span className="text-sm text-gray-600">{label}</span>}
    </div>
  );
};
