import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartMushroom  Smarter mushroom farming, powered by data",
  description:
    "Sensor-monitored button mushroom farming in Kenya. Shop fresh mushrooms, grow kits and spawn.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap"
        />
      </head>
      <body
        className="bg-background font-sans text-body-md text-on-surface antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
