import { createContext } from "react";
import type { CustomCard, IssueReport } from "../types";

export const JourneyActions = createContext<{
  cards: CustomCard[];
  addCard: (card: CustomCard) => void;
  report: (r: IssueReport) => void;
  claim: (date: string) => number;
  replay: () => void;
  target: (score: number) => void;
} | null>(null);

