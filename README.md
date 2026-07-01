# HireGraph AI — Candidate Ranking Engine

> **India Runs Data & AI Challenge** submission — Evidence-based AI candidate ranking system with an interactive recruiter dashboard.

---

## 🏆 What This Is

HireGraph AI is a two-part submission:

| Track | What it does |
|-------|-------------|
| **Track 1** — `rank.py` | Ranks 100,000 candidates against a job description in ~36 seconds on CPU. Outputs `submission.csv`. |
| **Track 2** — Express + React | Interactive recruiter dashboard with job detail view, candidate comparison, analytics charts, and an AI copilot. |

---

## 🚀 Quick Start

### Track 1 — Run the Ranker

**Requirements:** Python 3.8+, `pip install scikit-learn pandas pyyaml`

> ⚠️ **Download `candidates.jsonl` first** — it's 487 MB and not included in this repo.  
> Place it at: `dataset_hire/[PUB] India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/candidates.jsonl`  
> Download from the official [India Runs Data & AI Challenge](https://redrob.io) competition page.

```bash
python rank.py \
  --candidates "./dataset_hire/[PUB] India_runs_data_and_ai_challenge/India_runs_data_and_ai_challenge/candidates.jsonl" \
  --out ./submission.csv
```

Output: `submission.csv` with ranked candidates.

---

### Track 2 — Run the Dashboard

**Requirements:** Node.js 18+

```bash
cd backend_node_template_only/backend-node
npm install
npm run build
npm start
```

Open **[http://localhost:8000](http://localhost:8000)** in your browser.

---

## 🧠 Ranking Methodology

The ranker uses an **18-dimension hybrid scoring engine**:

| Dimension | Weight | Description |
|-----------|--------|-------------|
| Semantic similarity | 18% | TF-IDF Jaccard overlap of candidate profile vs JD |
| Skill match | 14% | Must-have + good-to-have skill coverage |
| Experience | 10% | Gaussian decay from required years |
| Project portfolio | 8% | Depth and quantity of projects |
| Domain relevance | 6% | Industry domain alignment |
| Career growth | 6% | Seniority trajectory |
| Recency | 6% | How recently skills were used |
| Leadership | 5% | Title-based leadership signals |
| Education | 5% | Degree tier scoring |
| Achievements | 4% | Quantified impact indicators |
| Behaviour | 4% | Communication & soft profile signals |
| Certification | 3% | Relevant certifications |
| Soft skills | 3% | JD soft-skill match |
| Stability | 3% | Job tenure consistency |
| Location | 2% | Location match |
| Culture fit | 2% | Culture alignment signals |
| Potential | 2% | Growth potential indicators |
| Learning | 1% | Continuous learning signals |

### Honeypot Detection

Two automatic honeypot filters are applied before scoring:
1. **Zero-duration skill fraud** — candidates claiming Expert/Advanced in 3+ skills with 0 months of use
2. **Date-span anomaly** — job durations claimed longer than the calendar span by >12 months

Honeypots are assigned score `0.0` and ranked last.

---

## 📁 Project Structure

```
HireGraph_AI/
├── rank.py                          # Track 1: Main ranking engine
├── submission.csv                   # Track 1: Competition output
├── submission_metadata.yaml         # Competition metadata
├── .gitignore
├── README.md
├── dataset_hire/                    # Competition dataset folder
│   └── [PUB] India_runs_data_and_ai_challenge/
│       ├── candidates.jsonl         # ← NOT in git (487 MB, download separately)
│       ├── candidate_schema.json
│       ├── sample_candidates.json
│       ├── validate_submission.py
│       └── ...
└── backend_node_template_only/
    └── backend-node/                # Track 2: Express + React dashboard
        ├── src/
        │   ├── app.ts               # API routes
        │   └── modules/ranking/
        │       ├── ranking.service.ts
        │       └── ranking.routes.ts
        ├── public/                  # Pre-built React frontend
        ├── package.json
        └── tsconfig.json
```

---

## ⚙️ Compute Environment

- **Platform:** Local CPU (no GPU required)
- **Python:** 3.11.4
- **OS:** Windows 11
- **Runtime:** ~36 seconds for 100K candidates
- **Network during ranking:** None

---

## 📄 Submission Files

| File | Description |
|------|-------------|
| `submission.csv` | Final ranked output (100K candidates × 10 jobs) |
| `submission_metadata.yaml` | Team & methodology details |
| `rank.py` | Fully reproducible ranking script |
