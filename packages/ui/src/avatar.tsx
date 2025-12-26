"use client";

import type { HTMLAttributes } from "react";
import { cn } from "./utils";

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: "sm" | "md" | "lg" | "xl";
  ring?: "none" | "green" | "yellow" | "orange" | "red";
}

export const Avatar = ({
  src,
  alt,
  fallback,
  size = "md",
  ring = "none",
  className,
  ...props
}: AvatarProps) => {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
    xl: "h-16 w-16 text-lg",
  };

  const rings = {
    none: "",
    green: "ring-2 ring-green-500 ring-offset-2",
    yellow: "ring-2 ring-yellow-500 ring-offset-2",
    orange: "ring-2 ring-orange-500 ring-offset-2",
    red: "ring-2 ring-red-500 ring-offset-2",
  };

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center rounded-full bg-gray-200 overflow-hidden",
        sizes[size],
        rings[ring],
        className
      )}
      {...props}
    >
      {src ? (
        <img src={src} alt={alt || "Avatar"} className="h-full w-full object-cover" />
      ) : (
        <span className="font-medium text-gray-600">{fallback || "?"}</span>
      )}
    </div>
  );
};
