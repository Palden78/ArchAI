"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot as childSlot} from "@radix-ui/react-slot";


import { cn } from "@/helpers/core";

//jan

// Define variants for the ActionButton
export const actionButtonStyles = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      intent: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outlined:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      dimension: {
        normal: "h-10 px-4 py-2",
        small: "h-9 rounded-md px-3",
        large: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      intent: "primary",
      dimension: "normal",
    },
  }
);

// Props interface
export interface ActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof actionButtonStyles> {
  useSlot?: boolean;
}

export const ActionButton = React.forwardRef<HTMLButtonElement, ActionButtonProps>(
  ({ className, intent, dimension, useSlot = false, ...rest }, ref) => {
    const Component = useSlot ? childSlot : "button";
    return (
      <Component
        className={cn(actionButtonStyles({ intent, dimension, className }))}
        ref={ref}
        {...rest}
      />
    );
  }
);

ActionButton.displayName = "ActionButton";


