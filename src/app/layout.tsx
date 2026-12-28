import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://joma-spm-web.vercel.app"),
  title: "JomA+ · SPM KSSM Question Bank & Revision Hub",
  description:
    "Instant SPM KSSM practice with 4,158 verified questions across 16 subjects & 378 chapters, Quick Revision Notes & Formulas, Timed Mock Exams, Mistake Review, and DELIMa PDF matching.",
  manifest: "/manifest.json",
  openGraph: {
    title: "JomA+ · SPM KSSM Question Bank & Revision Hub",
    description:
      "16 KSSM subjects · 378 chapters · 4,158 verified questions · 1,692 formulas · Timed SPM Mock Exams & Offline PWA.",
    type: "website",
    siteName: "JomA+ SPM",
  },
  twitter: {
    card: "summary_large_image",
    title: "JomA+ · SPM KSSM Question Bank & Revision Hub",
    description:
      "16 KSSM subjects · 378 chapters · 4,158 verified questions · Timed SPM Mock Exams & Revision Notes.",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "JomA+ SPM",
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f8fafc] text-[#0f172a] font-sans selection:bg-indigo-100 selection:text-indigo-900">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
