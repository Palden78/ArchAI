"use client";

import React from "react";
import { ThemeProvider as BaseThemeProvider } from "next-themes";
import type { ThemeProviderProps } from "next-themes/dist/types";

type AppThemeProviderProps = ThemeProviderProps & {
  children: React.ReactNode;
};

export function AppThemeProvider({
  children,
  ...themeOptions
}: AppThemeProviderProps) {
  return (
    <BaseThemeProvider {...themeOptions}>
      {children}
    </BaseThemeProvider>
  );
}
