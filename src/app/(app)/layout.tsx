import { Settings, Trophy } from "lucide-react";
import Link from "next/link";

import { LinkButton } from "@/components/link-button";
import { StaySignedIn } from "@/components/stay-signed-in";
import { Toaster } from "@/components/ui/sonner";
import { site } from "@/config/site";

const links = [
  { href: "/progress", label: "Progress", icon: Trophy },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b">
        <nav aria-label="Main" className="mx-auto flex w-full max-w-3xl items-center gap-1 px-4 py-1 sm:px-6">
          <Link href="/home" className="mr-auto inline-flex min-h-11 items-center text-lg font-semibold tracking-tight">
            {site.name}
          </Link>
          {links.map(({ href, label, icon: Icon }) => (
            <LinkButton key={href} href={href} variant="ghost">
              <Icon aria-hidden />
              <span className="max-sm:sr-only">{label}</span>
            </LinkButton>
          ))}
        </nav>
      </header>
      {children}
      <StaySignedIn />
      <Toaster position="top-center" />
    </>
  );
}
