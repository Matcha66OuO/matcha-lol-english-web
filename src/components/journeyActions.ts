import { createContext } from "react";
import type { IssueReport } from "../types";

export const JourneyActions = createContext<{
  report: (r: IssueReport) => void;
  claim: (date: string) => number;
  replay: () => void;
  target: (score: number) => void;
} | null>(null);

