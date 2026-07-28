import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { ColorProvider } from "@/lib/color-context";
import { ModificationsProvider } from "@/lib/modifications-context";

export const metadata: Metadata = {
  title: "OrderTrack Pro - Suivi de Commandes",
  description: "Plateforme de gestion et suivi de commandes",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen">
        <AuthProvider>
          <ColorProvider>
            <ModificationsProvider>
              {children}
            </ModificationsProvider>
          </ColorProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
