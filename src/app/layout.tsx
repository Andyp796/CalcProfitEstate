import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Калькулятор доходности недвижимости",
  description:
    "Сервис считает метрики доходности и сопоставляет их с альтернативной ставкой."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body className="min-h-screen font-sans">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-8 sm:px-6">
          {children}
        </div>
      </body>
    </html>
  );
}
