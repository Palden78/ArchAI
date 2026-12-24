
"use client"

import toast from "react-hot-toast"
import { NotifOptions } from "@/types/global"


export function useNotif() {
  function show({ title, description, variant, action }: NotifOptions) {
    toast.custom(
      (t) => (
        <div
          className={`relative flex w-full items-start gap-3 rounded-md border p-4 shadow-lg
            ${
              variant === "destructive"
                ? "border-destructive bg-destructive text-destructive-foreground"
                : "bg-background text-foreground"
            }`}
        >
          <div className="flex-1 space-y-1">
            {title && <p className="text-sm font-semibold">{title}</p>}
            {description && (
              <p className="text-sm opacity-90">{description}</p>
            )}
          </div>

          {action}

          <button
            onClick={() => toast.dismiss(t.id)}
            className="absolute right-2 top-2 opacity-60 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      ),
      { id: title } // prevents duplicates 
    )
  }

  return { toast: show }
}
