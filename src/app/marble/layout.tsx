import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "마블 룰렛 🎱",
  description: "물리 법칙이 적용된 마블 룰렛으로 결과를 랜덤 결정합니다.",
};

export default function MarbleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
