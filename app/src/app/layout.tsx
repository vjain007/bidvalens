import type { Metadata } from "next";
import localFont from "next/font/local";
import { Shell } from "@/components/shell";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const noto = localFont({
  src: [
    { path: "../fonts/NotoSans-Regular.ttf", weight: "400" },
    { path: "../fonts/NotoSans-Bold.ttf", weight: "600 700" },
  ],
  variable: "--font-noto",
});
const devanagari = localFont({
  src: "../fonts/NotoSansDevanagari-Regular.ttf",
  variable: "--font-deva",
  preload: false,
});

export const metadata: Metadata = {
  title: "BidVaLens",
  description: "Concept prototype of AI-assisted tender evaluation. All data is synthetic.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${noto.variable} ${devanagari.variable}`}>
      <body className="font-sans">
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
