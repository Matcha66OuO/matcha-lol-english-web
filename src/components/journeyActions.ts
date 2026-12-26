import { createContext } from "react";
import type { CustomCard, IssueReport, Progress } from "../types";

export const JourneyActions = createContext<{
  cards: CustomCard[];
  weakPoints: Progress["weakPoints"];
  addCard: (card: CustomCard) => void;
  report: (r: IssueReport) => void;
  claimWeekly: (key: string, id: number | "chest") => number;
  claim: (date: string) => number;
  replay: () => void;
  target: (score: number) => void;
} | null>(null);

