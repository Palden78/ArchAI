import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "highlight.js/styles/github-dark.min.css";
import "katex/dist/katex.min.css";
import { AppThemeProvider } from "@/theme/AppThemeProvider";
import { AppNotif } from "@/components/custom/appNotif";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ArchAI",
  description: "ArchAI — a web UI for the APSAP archaeological research assistant",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <AppThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
            {children}
            <AppNotif/>
        </AppThemeProvider>

      </body>
    </html>
  );
}
