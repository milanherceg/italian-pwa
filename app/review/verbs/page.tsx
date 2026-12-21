import type { Metadata } from "next";
import { VerbsHubClient } from "@/components/review/verbs-hub-client";

export const metadata: Metadata = {
  title: "Glagoli i oblici",
};

export default function VerbTrainerPage() {
  return <VerbsHubClient />;
}
