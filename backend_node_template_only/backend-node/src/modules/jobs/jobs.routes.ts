import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jobsPath = path.resolve(__dirname, "../../data/jobs.json");

export const jobsRouter = Router();

const getJobs = (): any[] => {
  try {
    const data = fs.readFileSync(jobsPath, "utf-8");
    return JSON.parse(data);
  } catch (e) {
    console.error("Failed to read jobs.json:", e);
    return [];
  }
};

jobsRouter.get("/", (_req, res) => {
  const jobs = getJobs();
  return res.json(jobs);
});

jobsRouter.get("/:jobId", (req, res) => {
  const jobs = getJobs();
  const job = jobs.find((j) => j.id === req.params.jobId);
  if (!job) {
    return res.status(404).json({ error: "Job not found" });
  }
  return res.json(job);
});

jobsRouter.post("/", async (req, res) => {
  const newJob = {
    id: `job-${Date.now()}`,
    title: req.body.title || "New Job Position",
    company: req.body.company || "HireGraph Partner",
    location: req.body.location || "Bengaluru",
    must_have_skills: req.body.mustHaveSkills || [],
    good_to_have_skills: req.body.goodToHaveSkills || [],
    description: req.body.rawJdText || "",
    required_experience_years: req.body.requiredExperienceYears || 0,
    created_at: new Date().toISOString()
  };
  
  try {
    const jobs = getJobs();
    jobs.push(newJob);
    fs.writeFileSync(jobsPath, JSON.stringify(jobs, null, 2));
    return res.status(201).json(newJob);
  } catch (e) {
    return res.status(500).json({ error: "Failed to create job" });
  }
});
