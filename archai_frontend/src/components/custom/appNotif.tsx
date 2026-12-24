
"use client"

import { Toaster } from "react-hot-toast"

export function AppNotif() {
  return (
    <Toaster
      position="bottom-right"
      toastOptions={
        {
        style: {
            maxWidth: "380px",
            width: "auto",
        },
    }}
    />
  )
}