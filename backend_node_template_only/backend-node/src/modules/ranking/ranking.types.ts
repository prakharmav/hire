export type RankingFeatures = {
  semantic: number;
  skill: number;
  experience: number;
  education: number;
  project: number;
  domain: number;
  careerGrowth: number;
  recency: number;
  leadership: number;
  achievements: number;
  behavior: number;
  certification: number;
  softSkill: number;
  location: number;
  stability: number;
  culture: number;
  potential: number;
  learning: number;
  confidence: number;
};

export type RankingResult = {
  rawScore: number;
  finalScore: number;
  confidenceScore: number;
  recommendation: "Strong Shortlist" | "Shortlist" | "Maybe" | "Not Recommended";
  breakdown: Record<string, number>;
};
