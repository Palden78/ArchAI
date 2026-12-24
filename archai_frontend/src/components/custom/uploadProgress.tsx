"use client";

import * as React from "react";
import * as ProgressCore from "@radix-ui/react-progress";
import { cn } from "@/helpers/core";

//jan

export interface UploadProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressCore.Root> {
  /** Progress percentage from 0–100 */
  progress?: number;
}

export const UploadProgress = React.forwardRef<
  React.ElementRef<typeof ProgressCore.Root>,
  UploadProgressProps
>(({ className, progress = 0, ...rest }, ref) => {
  return (
    <ProgressCore.Root
      ref={ref}
      className={cn(
        "relative h-4 w-full overflow-hidden rounded-full bg-secondary",
        className
      )}
      {...rest}
    >
      <ProgressCore.Indicator
        className="h-full bg-primary transition-transform duration-300 ease-out"
        style={{
          transform: `translateX(-${100 - progress}%)`,
        }}
      />
    </ProgressCore.Root>
  );
});

UploadProgress.displayName = "UploadProgress";
