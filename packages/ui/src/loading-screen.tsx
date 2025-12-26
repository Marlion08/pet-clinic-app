"use client";

import { Spinner } from "./spinner";
import { cn } from "./utils";

interface LoadingScreenProps {
  message?: string;
  className?: string;
}

export const LoadingScreen = ({
  message = "Loading...",
  className,
}: LoadingScreenProps) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center min-h-[400px]",
        className
      )}
    >
      <Spinner size="lg" />
      <p className="mt-4 text-gray-500">{message}</p>
    </div>
  );
};
