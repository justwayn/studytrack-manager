import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/styles/tailwind.css";

export const metadata: Metadata = {
  title: "StudyTrack Manager",
  icons: { icon: "/assets/studytrack-logo.png" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        {/* eslint-disable-next-line @next/next/no-css-tags -- Keep legacy CSS at its original asset URL and cascade position. */}
        <link rel="stylesheet" href="/assets/style.css" precedence="legacy" />
        {children}
      </body>
    </html>
  );
}
