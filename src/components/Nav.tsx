"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "사다리타기" },
  { href: "/marble", label: "마블 룰렛" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <nav className="flex justify-center gap-2 mb-8 animate-fade-in">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`nav-pill ${pathname === item.href ? "nav-pill-active" : ""}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
