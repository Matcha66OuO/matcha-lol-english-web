import { createContext } from "react";
import type { CustomCard, IssueReport } from "../types";

export const JourneyActions = createContext<{
  cards: CustomCard[];
  addCard: (card: CustomCard) => void;
  report: (r: IssueReport) => void;
  claimWeekly: (key: string, id: number | "chest") => number;
  claim: (date: string) => number;
  replay: () => void;
  target: (score: number) => void;
} | null>(null);

