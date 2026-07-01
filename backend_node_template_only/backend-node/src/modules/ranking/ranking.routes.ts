import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { rankCandidateForJob } from "./ranking.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jobsPath = path.resolve(__dirname, "../../data/jobs.json");
const candidatesPath = path.resolve(__dirname, "../../data/candidates.json");

export const rankingRouter = Router();

// In-memory cache for computed rankings per job
const rankingsCache: Record<string, any> = {};

const loadData = () => {
  try {
    const jobs = JSON.parse(fs.readFileSync(jobsPath, "utf-8"));
    const candidates = JSON.parse(fs.readFileSync(candidatesPath, "utf-8"));
    return { jobs, candidates };
  } catch (e) {
    console.error("Failed to load ranking seed data:", e);
    return { jobs: [], candidates: [] };
  }
};

const getRankingsForJob = (jobId: string) => {
  if (rankingsCache[jobId]) {
    return rankingsCache[jobId];
  }

  const { jobs, candidates } = loadData();
  const job = jobs.find((j: any) => j.id === jobId);
  if (!job) return null;

  const results = candidates.map((candidate: any) => {
    return rankCandidateForJob(candidate, job);
  });

  // Sort descending by finalScore
  results.sort((a: any, b: any) => b.score.final_score - a.score.final_score);

  const weights = {
    semantic: 18,
    skill: 14,
    experience: 10,
    education: 5,
    project: 8,
    domain: 6,
    careerGrowth: 6,
    recency: 6,
    leadership: 5,
    achievements: 4,
    behavior: 4,
    certification: 3,
    softSkill: 3,
    location: 2,
    stability: 3,
    culture: 2,
    potential: 2,
    learning: 1
  };

  rankingsCache[jobId] = { results, weights };
  return rankingsCache[jobId];
};

// POST /api/rank/:jobId -> Runs the ranker and returns results
rankingRouter.post("/:jobId", (req, res) => {
  const { jobId } = req.params;
  const data = getRankingsForJob(jobId);
  if (!data) {
    return res.status(404).json({ error: "Job not found" });
  }
  return res.json(data);
});

// GET /api/rank/:jobId/results -> Retrieves existing results
rankingRouter.get("/:jobId/results", (req, res) => {
  const { jobId } = req.params;
  const data = getRankingsForJob(jobId);
  if (!data) {
    return res.status(404).json({ error: "Job not found" });
  }
  return res.json(data);
});
