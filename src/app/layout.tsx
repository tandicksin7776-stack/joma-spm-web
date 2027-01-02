import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Outfit, Plus_Jakarta_Sans } from "next/font/google";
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

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://joma-spm-web.vercel.app"),
  title: "JomA+ — SPM KSSM Revision & Practice",
  description:
    "Energetic SPM KSSM practice across 16 subjects and 378 chapters: MCQs, structured essays, quick notes & formulas, timed mock exams, Paper 3 labs, and BM/English oral practice.",
  manifest: "/manifest.json",
  openGraph: {
    title: "JomA+ — SPM KSSM Revision & Practice",
    description:
      "16 KSSM subjects · 378 chapters · 4,158 verified questions · Timed SPM Mock Exams, Paper 3 Labs & Oral Practice.",
    type: "website",
    siteName: "JomA+ SPM",
  },
  twitter: {
    card: "summary_large_image",
    title: "JomA+ — SPM KSSM Revision & Practice",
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
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F5F7FB] text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-950">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
