import { describe, expect, it } from "vitest";
import { calculateRankingScore } from "../src/modules/ranking/ranking.service.js";
describe("calculateRankingScore", () => {
    it("returns a score between 0 and 100", () => {
        const result = calculateRankingScore({
            semantic: 1,
            skill: 1,
            experience: 1,
            education: 1,
            project: 1,
            domain: 1,
            careerGrowth: 1,
            recency: 1,
            leadership: 1,
            achievements: 1,
            behavior: 1,
            certification: 1,
            softSkill: 1,
            location: 1,
            stability: 1,
            culture: 1,
            potential: 1,
            learning: 1,
            confidence: 1
        });
        expect(result.finalScore).toBe(100);
        expect(result.recommendation).toBe("Strong Shortlist");
    });
});
