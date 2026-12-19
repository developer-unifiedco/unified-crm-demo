import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./spectra/reference.css";
import "./spectra/crm.css";

export const metadata: Metadata = {
  title: "CRM | Neoo Search FZE",
  description: "Manage sales, marketing, clients, projects and billing in the Neoo Search FZE CRM workspace.",
  icons: { icon: "/neoo.svg" },
};

export const viewport: Viewport = { themeColor: "#e9e9e9" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
