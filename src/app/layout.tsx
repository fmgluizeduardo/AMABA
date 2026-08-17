import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AMABA — Associação de Motoristas de Aplicativos de Barretos",
  description: "Sistema de cadastro de associados da AMABA. Cadastre-se e obtenha sua identificação digital com QR Code.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
