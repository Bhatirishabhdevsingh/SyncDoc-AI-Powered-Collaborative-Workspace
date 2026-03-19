import type { Metadata } from "next";
import { DeveloperPageClient } from "@/components/DeveloperPageClient";

export const metadata: Metadata = {
  title: "Rishabhadev Singh | Developer Page",
  description:
    "Developer showcase for Rishabhadev Singh featuring AI products, security-focused builds, and full-stack project highlights."
};

export default function DeveloperPage() {
  return <DeveloperPageClient />;
}
