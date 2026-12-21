import type { Metadata } from "next";
import { WordsLibraryClient } from "@/components/review/words-library-client";

export const metadata: Metadata = {
  title: "Moje riječi",
};

export default function ReviewWordsPage() {
  return <WordsLibraryClient />;
}
