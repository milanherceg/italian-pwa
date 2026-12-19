import type { Metadata } from "next";
import { WeakSpotsClient } from "@/components/review/weak-spots-client";

export const metadata: Metadata = {
  title: "Popravi slabe točke",
};

export default function WeakSpotsPage() {
  return <WeakSpotsClient />;
}
