import type { Metadata } from "next";
import { HandsFreeClient } from "@/components/review/hands-free-client";

export const metadata: Metadata = {
  title: "U hodu / U autu · Hands-free",
};

export default function HandsFreePage() {
  return <HandsFreeClient />;
}
