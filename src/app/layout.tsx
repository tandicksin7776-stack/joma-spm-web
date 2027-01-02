import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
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
  title: "Jom A+ — SPM KSSM Campus & Revision Hub",
  description:
    "Modern Malaysian SPM KSSM revision app across 16 subjects and 378 chapters: MCQs, structured essays, clean study notes, timed mock exams, Paper 3 labs, and BM/English oral practice.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Jom A+ — SPM KSSM Campus & Revision Hub",
    description:
      "16 KSSM subjects · 378 chapters · 4,158 verified questions · Timed SPM Mock Exams, Paper 3 Labs & Oral Practice.",
    type: "website",
    siteName: "Jom A+ SPM",
  },
  twitter: {
    card: "summary_large_image",
    title: "Jom A+ — SPM KSSM Campus & Revision Hub",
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
    title: "Jom A+ SPM",
  },
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-indigo-100 selection:text-indigo-950">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
