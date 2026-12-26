import { LinkTabs } from "@/components/link-tabs";

const pages = [
  { href: "/admin", label: "Content" },
  { href: "/admin/users", label: "Users" },
] as const;

export const AdminTabs = ({ current }: { current: (typeof pages)[number]["href"] }) => (
  <LinkTabs label="Admin" items={pages.map((page) => ({ ...page, isCurrent: page.href === current }))} />
);
