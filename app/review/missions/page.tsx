import type { Metadata } from "next";
import { VoiceMissionsHub } from "@/components/review/voice-missions-hub";

export const metadata: Metadata = {
  title: "Glasovne misije · Snađi se u situaciji",
};

export default function VoiceMissionsPage() {
  return <VoiceMissionsHub />;
}
