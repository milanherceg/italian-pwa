import type { Metadata } from "next";
import { TrapsHubClient } from "@/components/review/traps-hub-client";

export const metadata: Metadata = {
  title: "Lažni prijatelji i suglasnici",
};

export default function TrapsHubPage() {
  return <TrapsHubClient />;
}
