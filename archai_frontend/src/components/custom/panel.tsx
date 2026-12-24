import * as React from "react"
import { cn } from "@/helpers/core"


//jan

export const Panel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...rest }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-lg border bg-card text-card-foreground shadow-sm",
      className
    )}
    {...rest}
  />
))
Panel.displayName = "Panel"


export const PanelBody = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...rest }, ref) => (
  <div
    ref={ref}
    className={cn("p-6 pt-0", className)}
    {...rest}
  />
))
PanelBody.displayName = "PanelBody"


