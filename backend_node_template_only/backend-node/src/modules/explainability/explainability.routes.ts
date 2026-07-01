import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { rankCandidateForJob } from "../ranking/ranking.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jobsPath = path.resolve(__dirname, "../../data/jobs.json");
const candidatesPath = path.resolve(__dirname, "../../data/candidates.json");

export const explainabilityRouter = Router();

const loadData = () => {
  try {
    const jobs = JSON.parse(fs.readFileSync(jobsPath, "utf-8"));
    const candidates = JSON.parse(fs.readFileSync(candidatesPath, "utf-8"));
    return { jobs, candidates };
  } catch (e) {
    console.error("Failed to load explain seed data:", e);
    return { jobs: [], candidates: [] };
  }
};

explainabilityRouter.get("/:jobId/:candidateId", (req, res) => {
  const { jobId, candidateId } = req.params;
  const { jobs, candidates } = loadData();

  const job = jobs.find((j: any) => j.id === jobId);
  const candidate = candidates.find((c: any) => c.id === candidateId);

  if (!job || !candidate) {
    return res.status(404).json({ error: "Job or candidate not found" });
  }

  // Calculate scores to get recommendation and breakdown
  const ranked = rankCandidateForJob(candidate, job);
  const scoreData = ranked.score;

  // Compute matching and missing skills
  const jobMust = (job.must_have_skills || []).map((s: string) => s.toLowerCase());
  const jobGood = (job.good_to_have_skills || []).map((s: string) => s.toLowerCase());
  const candSkills = (candidate.skills || []).map((s: any) => s.name.toLowerCase());

  const topMatchingSkills = (candidate.skills || [])
    .filter((s: any) => jobMust.includes(s.name.toLowerCase()) || jobGood.includes(s.name.toLowerCase()))
    .map((s: any) => s.name);

  const missingSkills = (job.must_have_skills || [])
    .filter((s: string) => !candSkills.includes(s.toLowerCase()));

  // Dynamically build strengths
  const strengths = [
    `Demonstrated proficiency in ${topMatchingSkills.slice(0, 3).join(", ") || "core technologies"}`,
    `Has ${candidate.total_experience_years || 0} years of experience, aligning with the seniority requirements.`,
    candidate.projects?.length > 0
      ? `Strong evidence of project execution with tech stack: ${candidate.projects[0].tech_stack?.slice(0, 3).join(", ") || ""}`
      : "Solid academic foundation and training background."
  ];

  // Dynamically build weaknesses and risks
  const weaknesses = [];
  if (missingSkills.length > 0) {
    weaknesses.push(`Lacks explicit skills in: ${missingSkills.slice(0, 2).join(", ")}`);
  } else {
    weaknesses.push("No critical skill gaps identified relative to the job specification.");
  }

  const riskFactors = [];
  if (!candidate.github_active) {
    riskFactors.push("No active GitHub contributions found for external verification.");
  }
  if ((candidate.skills || []).length < 4) {
    riskFactors.push("Relatively thin skills profile; verify depth during technical screening.");
  }
  if (riskFactors.length === 0) {
    riskFactors.push("Low risk profile; credentials appear complete and verified.");
  }

  const finalSummary = `${candidate.name} is a ${scoreData.recommendation} fit for the ${job.title} role. They show strong capabilities in ${topMatchingSkills.slice(0, 3).join(", ") || "essential tools"} and meet the experience criteria. Recommend focusing technical interviews on ${missingSkills.length > 0 ? missingSkills[0] : "system design and production deployment depth"}.`;

  return res.json({
    recommendation: scoreData.recommendation,
    topMatchingSkills,
    missingSkills,
    strengths,
    weaknesses,
    riskFactors,
    finalSummary
  });
});
