import type { Metadata } from "next";
import { VerbTrainerClient } from "@/components/review/verb-trainer-client";

export const metadata: Metadata = {
  title: "Vježbač glagola",
};

export default function VerbTrainerPage() {
  return <VerbTrainerClient />;
}
