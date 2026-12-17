import type { Metadata, Viewport } from "next";
import { Inter, Roboto_Slab } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const robotoSlab = Roboto_Slab({
  variable: "--font-roboto-slab",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Ecomm-Ranch – Controle de gastos",
  description:
    "Controle de gastos do rancho dividido entre três sócios: despesas fixas e extraordinárias, cota de cada um e acertos.",
  applicationName: "EcomRanch",
  // Nome e aparência quando o app é adicionado à tela de início do iPhone.
  appleWebApp: { capable: true, title: "EcomRanch", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#2e1d12" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${robotoSlab.variable} antialiased`}>
      <body>
        {children}
        <Toaster position="bottom-center" offset={{ bottom: 100 }} mobileOffset={{ bottom: 100 }} />
      </body>
    </html>
  );
}
