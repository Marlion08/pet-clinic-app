"use client";

import { Avatar, type AvatarProps } from "./avatar";
import { cn } from "./utils";

interface PetAvatarProps extends Omit<AvatarProps, "ring"> {
  petName: string;
  riskLevel?: "low" | "mild" | "moderate" | "high" | "critical";
}

export const PetAvatar = ({
  petName,
  riskLevel = "low",
  fallback,
  ...props
}: PetAvatarProps) => {
  const riskToRing: Record<string, AvatarProps["ring"]> = {
    low: "green",
    mild: "yellow",
    moderate: "orange",
    high: "red",
    critical: "red",
  };

  const petFallback = fallback || petName.charAt(0).toUpperCase();

  return (
    <Avatar
      ring={riskToRing[riskLevel]}
      fallback={petFallback}
      alt={petName}
      {...props}
    />
  );
};
