import { Donation } from "@/components/ui/Donation";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Khmer } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoSansKhmer = Noto_Sans_Khmer({
  variable: "--font-noto-sans-khmer",
  subsets: ["khmer"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "APIHub — API Collaboration Platform",
  description: "Design, test, and collaborate on APIs — all in one place. Shared collections, environments, and history for every engineer.",
  openGraph: {
    title: "APIHub — API Collaboration Platform",
    description: "Design, test, and collaborate on APIs — all in one place. Shared collections, environments, and history for every engineer.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "APIHub — API Collaboration Platform",
    description: "Design, test, and collaborate on APIs — all in one place.",
  },
};

const themeScript = `(function(){try{var t=localStorage.getItem('apihub-theme');var dark=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.classList.toggle('light',!dark);}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSansKhmer.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
       <Donation/>
      </body>
    </html>
  );
}
