
"use client";

//For client side redirection by checking for the access token

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ClientRedirect() {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      // Token exists, redirect to home page
      router.push("/landing");
    } else {
      // No token, redirect to signin
      router.push("/signin");
    }
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5">
    <div className="relative">
      <div className="w-24 h-24 border-4 border-primary/20 rounded-full" />
      <div className="absolute inset-0 w-24 h-24 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>

    <span className="text-sm font-medium text-muted-foreground animate-pulse">
      Redirecting…
    </span>
</div>
  );
}