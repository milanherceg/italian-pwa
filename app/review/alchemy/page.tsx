import type { Metadata } from "next";
import { AlchemyClient } from "@/components/review/alchemy-client";

export const metadata: Metadata = {
  title: "Alkemija prijedloga i zamjenica",
};

export default function AlchemyPage() {
  return <AlchemyClient />;
}
