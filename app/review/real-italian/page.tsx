import type { Metadata } from "next";
import { RealItalianClient } from "@/components/review/real-italian-client";

export const metadata: Metadata = {
  title: "Kako se stvarno govori",
};

export default function RealItalianPage() {
  return <RealItalianClient />;
}
