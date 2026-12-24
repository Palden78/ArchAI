"use client"

import * as React from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { XMarkIcon } from "@heroicons/react/24/outline"

import { cn } from "@/helpers/core"
import { UICitation } from "@/types/chat"

/**
 * Visually hidden utility for accessible but invisible labels.
 */
const VisuallyHidden = ({ children }: { children: React.ReactNode }) => (
  <Dialog.Title asChild>
    <span className="sr-only">{children}</span>
  </Dialog.Title>
)

/**
 * Root container for the citation modal dialog.
 */
const CitationModalRoot = Dialog.Root

/**
 * Trigger element that opens the modal (the citation anchor).
 */
const CitationModalTrigger = Dialog.Trigger

/**
 * Overlay/backdrop that darkens the background.
 */
const CitationModalOverlay = React.forwardRef<
  React.ElementRef<typeof Dialog.Overlay>,
  React.ComponentPropsWithoutRef<typeof Dialog.Overlay>
>(({ className, ...props }, ref) => (
  <Dialog.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm",
      "data-[state=open]:animate-in data-[state=closed]:animate-out",
      "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
))
CitationModalOverlay.displayName = Dialog.Overlay.displayName

/**
 * The centered modal content panel.
 */
const CitationModalContent = React.forwardRef<
  React.ElementRef<typeof Dialog.Content>,
  React.ComponentPropsWithoutRef<typeof Dialog.Content>
>(({ className, ...props }, ref) => (
  <Dialog.Portal>
    <CitationModalOverlay />
    <Dialog.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%]",
        "w-full max-w-2xl max-h-[80vh] overflow-y-auto",
        "rounded-xl border bg-background p-6 shadow-2xl",
        "data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        "data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]",
        "data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
        className
      )}
      {...props}
    >
      {/* Accessible title (visually hidden but available to screen readers) */}
      <VisuallyHidden>Citation Details</VisuallyHidden>
      {props.children}
    </Dialog.Content>
  </Dialog.Portal>
))
CitationModalContent.displayName = Dialog.Content.displayName

/**
 * Close button for the modal.
 */
const CitationModalClose = Dialog.Close

/**
 * Citation modal display component with all the citation details.
 */
interface CitationModalDisplayProps {
  citation: UICitation
  citationInfo?: {
    knowledge_base: {
      name: string
    }
    document: {
      file_name: string
      knowledge_base: {
        name: string
      }
    }
  }
}

export const CitationModalDisplay: React.FC<CitationModalDisplayProps> = ({
  citation,
  citationInfo,
}) => {
  return (
    <div className="space-y-4">
      {/* Header with document info */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-primary">
            <span className="text-lg font-bold">#{citation.id}</span>
          </div>
          <div className="flex-1 min-w-0">
            {citationInfo && (
              <>
                <div className="font-semibold text-foreground truncate">
                  {citationInfo.document.file_name}
                </div>
                <div className="text-sm text-muted-foreground truncate">
                  {citationInfo.knowledge_base.name}
                </div>
              </>
            )}
            {!citationInfo && (
              <div className="font-semibold text-foreground">
                Document {citation.id}
              </div>
            )}
          </div>
        </div>
        <Dialog.Close asChild>
          <button
            type="button"
            className="flex-shrink-0 rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            <XMarkIcon className="w-5 h-5" />
            <span className="sr-only">Close</span>
          </button>
        </Dialog.Close>
      </div>

      {/* Metadata section (moved to top) */}
      {citation.metadata && Object.keys(citation.metadata).length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-medium text-muted-foreground">
            Metadata
          </div>
          <div className="p-4 rounded-lg bg-muted/30 border space-y-2">
            {Object.entries(citation.metadata).map(([key, value]) => (
              <div key={key} className="flex gap-3 text-sm">
                <span className="font-medium text-muted-foreground min-w-[120px] capitalize">
                  {key.replace(/([A-Z])/g, ' $1').trim()}:
                </span>
                <span className="text-foreground flex-1 break-words">
                  {String(value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Citation text (moved after metadata) */}
      <div className="space-y-2">
        <div className="text-sm font-medium text-muted-foreground">
          Citation Text
        </div>
        <div className="p-4 rounded-lg bg-muted/50 border">
          <p className="text-foreground leading-relaxed whitespace-pre-wrap">
            {citation.text || "No citation text available"}
          </p>
        </div>
      </div>

      {/* Footer with keyboard hint */}
      <div className="pt-2 border-t">
        <p className="text-xs text-muted-foreground text-center">
          Press <kbd className="px-2 py-0.5 rounded bg-muted font-mono text-xs">Esc</kbd> or click outside to close
        </p>
      </div>
    </div>
  )
}

export {
  CitationModalRoot,
  CitationModalTrigger,
  CitationModalContent,
  CitationModalClose,
}
