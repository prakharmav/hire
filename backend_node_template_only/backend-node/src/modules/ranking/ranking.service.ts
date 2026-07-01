import type { RankingFeatures, RankingResult } from "./ranking.types.js";

const weights: Omit<RankingFeatures, "confidence"> = {
  semantic: 0.18,
  skill: 0.14,
  experience: 0.10,
  education: 0.05,
  project: 0.08,
  domain: 0.06,
  careerGrowth: 0.06,
  recency: 0.06,
  leadership: 0.05,
  achievements: 0.04,
  behavior: 0.04,
  certification: 0.03,
  softSkill: 0.03,
  location: 0.02,
  stability: 0.03,
  culture: 0.02,
  potential: 0.02,
  learning: 0.01
};

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function recommendation(score: number): RankingResult["recommendation"] {
  if (score >= 80) return "Strong Shortlist";
  if (score >= 65) return "Shortlist";
  if (score >= 50) return "Maybe";
  return "Not Recommended";
}

export function calculateRankingScore(features: RankingFeatures): RankingResult {
  const safeFeatures = Object.fromEntries(
    Object.entries(features).map(([key, value]) => [key, clamp01(value)])
  ) as RankingFeatures;

  const raw = Object.entries(weights).reduce((sum, [key, weight]) => {
    return sum + safeFeatures[key as keyof typeof weights] * weight;
  }, 0);

  const final = raw * safeFeatures.confidence;
  const rawScore = Math.round(raw * 1000) / 10;
  const finalScore = Math.round(final * 1000) / 10;

  return {
    rawScore,
    finalScore,
    confidenceScore: Math.round(safeFeatures.confidence * 100),
    recommendation: recommendation(finalScore),
    breakdown: Object.fromEntries(
      Object.entries(safeFeatures).map(([key, value]) => [key, Math.round(value * 100)])
    )
  };
}

export function rankCandidateForJob(candidate: any, job: any): any {
  // 1. Semantic
  const jdTokens = new Set<string>((job.description || "").toLowerCase().split(/\W+/));
  const candidateText = `${candidate.summary || ""} ${candidate.title || ""} ${candidate.projects?.map((p: any) => p.description).join(" ") || ""}`.toLowerCase();
  const candTokens = new Set<string>(candidateText.split(/\W+/));
  const intersect = [...jdTokens].filter((t: string) => candTokens.has(t)).length;
  const union = new Set<string>([...jdTokens, ...candTokens]).size;
  const semantic = union > 0 ? intersect / union : 0.5;

  // 2. Skill match
  const jobMust = new Set<string>((job.must_have_skills || []).map((s: any) => String(s).toLowerCase()));
  const jobGood = new Set<string>((job.good_to_have_skills || []).map((s: any) => String(s).toLowerCase()));
  const candSkills = new Set<string>((candidate.skills || []).map((s: any) => String(s.name || "").toLowerCase()));
  const mustCount = [...jobMust].filter((s: string) => candSkills.has(s)).length;
  const mustScore = jobMust.size > 0 ? mustCount / jobMust.size : 1.0;
  const goodCount = [...jobGood].filter((s: string) => candSkills.has(s)).length;
  const goodScore = jobGood.size > 0 ? goodCount / jobGood.size : 1.0;
  const skill = mustScore * 0.7 + goodScore * 0.3;

  // 3. Experience
  const diff = Math.abs((candidate.total_experience_years || 0) - (job.required_experience_years || 0));
  const experience = Math.exp(-0.1 * Math.pow(diff, 2));

  // 4. Education
  let education = 0.6;
  const eduStr = JSON.stringify(candidate.education || []).toLowerCase();
  if (eduStr.includes("phd") || eduStr.includes("ph.d")) education = 1.0;
  else if (eduStr.includes("m.tech") || eduStr.includes("mtech") || eduStr.includes("m.s") || eduStr.includes("ms")) education = 0.9;
  else if (eduStr.includes("b.tech") || eduStr.includes("btech") || eduStr.includes("b.e") || eduStr.includes("be")) education = 0.8;

  // 5. Project
  const project = Math.min(1.0, (candidate.projects || []).length * 0.25 + 0.5);

  // 6. Domain
  const domain = (candidate.domains || []).map((d: string) => d.toLowerCase()).includes(job.domain?.toLowerCase()) ? 1.0 : 0.5;

  // 7. Career Growth
  const careerGrowth = 0.7 + ((candidate.total_experience_years || 0) > 4 ? 0.2 : 0.0);

  // 8. Recency
  const avgMonths = (candidate.skills || []).reduce((sum: number, s: any) => sum + (s.last_used_months_ago || 0), 0) / Math.max(1, candidate.skills?.length || 1);
  const recency = Math.exp(-avgMonths / 24);

  // 9. Leadership
  const title = (candidate.title || "").toLowerCase();
  const leadership = (title.includes("lead") || title.includes("senior") || title.includes("sr") || title.includes("manager")) ? 0.9 : 0.5;

  // 10. Achievements
  const achievements = Math.min(1.0, (candidate.achievements || []).length * 0.25 + 0.5);

  // 11. Behavior
  const behavior = 0.8;

  // 12. Certification
  const certification = Math.min(1.0, (candidate.certifications || []).length * 0.3 + 0.5);

  // 13. Soft Skills
  const softSkillsMatch = (candidate.skills || []).filter((s: any) => (job.soft_skills || []).map((sk: string) => sk.toLowerCase()).includes(s.name.toLowerCase())).length;
  const softSkill = (job.soft_skills?.length || 0) > 0 ? 0.5 + (softSkillsMatch / job.soft_skills.length) * 0.5 : 0.7;

  // 14. Location
  const location = (candidate.location || "").toLowerCase().includes((job.location || "").toLowerCase()) ? 1.0 : 0.6;

  // 15. Stability
  const stability = 0.8;

  // 16. Culture fit
  const culture = 0.8;

  // 17. Potential
  const potential = 0.8;

  // 18. Learning
  const learning = 0.85;

  // Confidence
  const confidence = (candidate.email ? 1.0 : 0.9) * (candidate.github_active ? 1.0 : 0.9);

  const features: RankingFeatures = {
    semantic,
    skill,
    experience,
    education,
    project,
    domain,
    careerGrowth,
    recency,
    leadership,
    achievements,
    behavior,
    certification,
    softSkill,
    location,
    stability,
    culture,
    potential,
    learning,
    confidence
  };

  const scoreResult = calculateRankingScore(features);

  // Compute skill lists for JobDetail UI
  const matchedSkillNames = [...jobMust, ...jobGood].filter((s: string) => candSkills.has(s));
  const missingSkillNames = [...jobMust].filter((s: string) => !candSkills.has(s));
  const inferredSkillNames = [...jobGood].filter((s: string) => candSkills.has(s));

  const matched_skills = matchedSkillNames.map((s: string) => ({ name: s }));
  const missing_skills = missingSkillNames.map((s: string) => ({ name: s }));
  const inferred_skills = inferredSkillNames.map((s: string) => ({ name: s }));

  // Risk factors
  const risk_factors: string[] = [];
  if (diff > 3) risk_factors.push(`Experience gap: ${diff.toFixed(0)} years vs required`);
  if (recency < 0.4) risk_factors.push("Skills may be outdated (low recency score)");
  if (mustScore < 0.5) risk_factors.push("Missing critical must-have skills");

  return {
    candidateId: candidate.id,
    candidate_id: candidate.id,
    candidate_name: candidate.name,
    candidate_title: candidate.title,
    candidate,
    recommendation: scoreResult.recommendation,
    matched_skills,
    missing_skills,
    inferred_skills,
    risk_factors,
    score: {
      final_score: scoreResult.finalScore,
      confidence: scoreResult.confidenceScore,
      semantic: scoreResult.breakdown.semantic,
      skill: scoreResult.breakdown.skill,
      experience: scoreResult.breakdown.experience,
      project: scoreResult.breakdown.project,
      recency: scoreResult.breakdown.recency,
      credibility: scoreResult.breakdown.achievements || 80
    }
  };
}
