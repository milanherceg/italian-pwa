import type { Metadata } from "next";
import { TravelPocketClient } from "@/components/travel/travel-pocket-client";

export const metadata: Metadata = {
  title: "Putni džep · Parla",
};

export default function TravelPage() {
  return <TravelPocketClient />;
}
