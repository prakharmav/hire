import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const candidatesPath = path.resolve(__dirname, "../../data/candidates.json");

export const candidatesRouter = Router();

const getCandidates = (): any[] => {
  try {
    const data = fs.readFileSync(candidatesPath, "utf-8");
    return JSON.parse(data);
  } catch (e) {
    console.error("Failed to read candidates.json:", e);
    return [];
  }
};

candidatesRouter.get("/", (_req, res) => {
  const candidates = getCandidates();
  return res.json(candidates);
});

candidatesRouter.get("/:candidateId", (req, res) => {
  const candidates = getCandidates();
  const candidate = candidates.find((c) => c.id === req.params.candidateId);
  if (!candidate) {
    return res.status(404).json({ error: "Candidate not found" });
  }
  return res.json(candidate);
});
