import { createContext } from "react";
import type { CustomCard, IssueReport, Progress } from "../types";
import type { Slot } from "../engine/cat";

export const JourneyActions = createContext<{
  cards: CustomCard[];
  weakPoints: Progress["weakPoints"];
  addCard: (card: CustomCard) => void;
  report: (r: IssueReport) => void;
  claim: (date: string) => number;
  // Free chests: App opens them and plays the ceremony over any screen.
  openGift: (kind: "daily" | "weekly") => void;
  // The weekly boss: its page, and one round on its theme.
  openBoss: () => void;
  themeDrill: (boss: string) => void;
  // The festival: its page, and one festival word answered right.
  openFestival: () => void;
  learnFestival: (term: string) => void;
  // Matcha the cat: the page, the level-up ceremony and what the cat wears.
  openMatcha: (claim: boolean) => void;
  claimLevels: () => boolean;
  dress: (slot: Slot | "form", choice?: string | number) => void;
  replay: () => void;
  target: (score: number) => void;
} | null>(null);

