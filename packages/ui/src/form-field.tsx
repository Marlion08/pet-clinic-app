"use client";

import type { ReactNode } from "react";
import { cn } from "./utils";

interface FormFieldProps {
  children: ReactNode;
  className?: string;
}

export const FormField = ({ children, className }: FormFieldProps) => {
  return <div className={cn("mb-4", className)}>{children}</div>;
};

interface FormLabelProps {
  children: ReactNode;
  htmlFor?: string;
  required?: boolean;
  className?: string;
}

export const FormLabel = ({
  children,
  htmlFor,
  required,
  className,
}: FormLabelProps) => {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("block text-sm font-medium text-gray-700 mb-1", className)}
    >
      {children}
      {required && <span className="text-red-500 ml-1">*</span>}
    </label>
  );
};

interface FormErrorProps {
  message?: string;
  className?: string;
}

export const FormError = ({ message, className }: FormErrorProps) => {
  if (!message) return null;
  return <p className={cn("mt-1 text-sm text-red-600", className)}>{message}</p>;
};
