import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { RoleProvider } from "@/context/RoleContext";
import { AuthGate } from "@/components/AuthGate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DevPulse - Agile SEPM Analytics & Task Pipeline",
  description: "Real-time Agile engineering dashboard, project task governance, and interactive Task Pipeline.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark`}
    >
      <body className="min-h-full flex flex-col bg-[#09090B] text-zinc-100 font-sans antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <RoleProvider>
          <AuthGate>
            <Navbar />
            <main className="flex-1">{children}</main>
          </AuthGate>
        </RoleProvider>
      </body>
    </html>
  );
}
