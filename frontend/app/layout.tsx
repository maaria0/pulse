import type { Metadata } from "next";
import "./globals.css";

import { Sidebar } from "@/components/layout/sidebar";
import { QueryProvider } from "@/lib/query-provider";

export const metadata: Metadata = {
  title: "Pulse",
  description: "Cross-platform system monitoring and diagnostics",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <div className="flex min-h-screen">
            <Sidebar />
            <main className="min-w-0 flex-1">{children}</main>
          </div>
        </QueryProvider>
      </body>
    </html>
  );
}

