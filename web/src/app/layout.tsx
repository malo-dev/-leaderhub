import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TopProgress } from "@/components/TopProgress";
import { StoreProvider } from "@/store/StoreProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cadence",
  description: "Gestion de projet claire pour les indépendants et les petites équipes.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Wix+Madefor+Display:wght@500;600;700&family=Instrument+Sans:wght@400;500;600&family=Spline+Sans+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-gradient-to-br from-mesh-blue via-mesh-lavender to-mesh-peach text-light-on-surface font-body antialiased relative overflow-x-hidden min-h-screen">
        <StoreProvider>
          <TopProgress />
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
