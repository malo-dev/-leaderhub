import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

// Every page inside the (app) folder gets the sidebar and needs a session.
// The parentheses mean the folder name is not part of the URL.
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
