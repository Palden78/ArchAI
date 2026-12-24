"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/helpers/core";

//jan
// CVA configuration for the tag component
const tagStyles = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      appearance: {
        primary: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        warning: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
      },
    },
    defaultVariants: {
      appearance: "primary",
    },
  }
);

// Props interface for the Tag component
export interface TagProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof tagStyles> {}

// Tag component written as arrow function
export const Tag: React.FC<TagProps> = ({ appearance, className, ...props }) => (
  <div className={cn(tagStyles({ appearance }), className)} {...props} />
);

export { tagStyles };
