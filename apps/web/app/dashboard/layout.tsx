import type { Metadata } from "next";
import { noIndexRobots } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Espace de surveillance",
  robots: noIndexRobots
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
