import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Encontro da Família",
  description: "Registre quando você vai chegar ao encontro da família.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
