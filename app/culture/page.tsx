import type { Metadata } from "next";
import { CultureClient } from "@/components/culture/culture-client";

export const metadata: Metadata = {
  title: "Talijanske geste i nepisana pravila",
};

export default function CulturePage() {
  return <CultureClient />;
}
