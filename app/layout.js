import { Analytics } from "@vercel/analytics/next";

export const metadata = {
  title: "Góc mèo — Vuốt ve mèo",
  description: "Chọn một chú mèo và vuốt ve bộ lông trong khung ảnh nhìn từ trên xuống.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body>
        {children}
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
