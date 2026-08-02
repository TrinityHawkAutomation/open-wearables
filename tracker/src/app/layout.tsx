import type { Metadata } from "next";

import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "Health Tracker",
  description: "Apple Health daily summaries, trends, forecasts and coaching on top of Open Wearables",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-text">
        <div className="mx-auto max-w-6xl px-4 pb-16">
          <Nav />
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
