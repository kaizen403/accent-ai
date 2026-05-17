import type { Metadata } from "next";
import { Toaster } from "sonner";
import { TitleBar } from "@/components/title-bar";
import { Footer } from "@/components/footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "AccentAI",
  description: "AI-powered accent coaching",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased text-foreground bg-background min-h-screen flex flex-col overflow-hidden">
        <TitleBar />
        <main className="flex-1 overflow-y-auto">{children}</main>
        <Footer />
        <Toaster
          richColors
          position="top-center"
          theme="dark"
          toastOptions={{
            style: {
              background: "#1a1a1a",
              border: "1px solid #2a2a2a",
              color: "#fafafa",
            },
          }}
        />
      </body>
    </html>
  );
}
