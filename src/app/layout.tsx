import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://joma-spm-web.vercel.app"),
  title: "JomA+ — SPM KSSM Revision & Practice",
  description:
    "Focused SPM KSSM practice across 16 subjects and 378 chapters: MCQs, structured essays, quick notes & formulas, timed mock exams, Paper 3 labs, and BM/English oral practice.",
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
  themeColor: "#FAF9F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF9F6] text-stone-900 font-sans selection:bg-teal-100 selection:text-teal-950">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
