import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MunimFlow — Voice-First B2B Wholesale OS",
  description:
    "Order-to-Cash, Inventory, Margin Protection, Credit Control, Tally & GSTR-1 Compliance for Indian Distributors",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
