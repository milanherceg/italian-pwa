import type { Metadata } from "next";
import { VerbTrainerClient } from "@/components/review/verb-trainer-client";

export const metadata: Metadata = {
  title: "Verb Conjugation Trainer",
};

export default function VerbTrainerPage() {
  return <VerbTrainerClient />;
}
