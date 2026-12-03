import { redirect } from "next/navigation";

// The home address has no screen of its own: it opens the dashboard.
export default function Home() {
  redirect("/projets");
}
