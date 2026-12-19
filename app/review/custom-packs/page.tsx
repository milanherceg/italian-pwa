import type { Metadata } from "next";
import { CustomPacksClient } from "@/components/review/custom-packs-client";

export const metadata: Metadata = {
  title: "Spremi me za… · Moji paketi",
};

export default function CustomPacksPage() {
  return <CustomPacksClient />;
}
