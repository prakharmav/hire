#!/usr/bin/env python3
import json
import csv
import sys
import os
import re
import argparse
import time
from datetime import datetime
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Constants based on JD requirements
MUST_HAVE_SKILLS = [
    'embeddings', 'vector search', 'elasticsearch', 'faiss', 'bm25', 
    'hybrid search', 'qdrant', 'weaviate', 'pinecone', 'information retrieval', 
    'ranking systems', 'ndcg', 'map'
]

CORE_AI_ML_SKILLS = [
    'python', 'machine learning', 'nlp', 'pytorch', 'tensorflow', 
    'transformers', 'bert', 'llms', 'rag', 'scikit-learn', 'xgboost', 
    'deep learning', 'hugging face'
]

NICE_TO_HAVE_SKILLS = [
    'mlops', 'mlflow', 'docker', 'fastapi', 'kubeflow', 'spark', 
    'prompt engineering', 'lora', 'weights & biases', 'opencv', 'cnn'
]

DISQUALIFY_TITLES = [
    'marketing manager', 'accountant', 'civil engineer', 'mechanical engineer', 
    'hr manager', 'customer support', 'sales executive', 'graphic designer', 
    'content writer'
]

CONSULTING_COMPANIES = [
    'tcs', 'infosys', 'wipro', 'accenture', 'cognizant', 'capgemini', 'hcl', 'tech mahindra'
]

# Weights according to system design spec
WEIGHTS = {
    'semantic': 0.18,
    'skill': 0.14,
    'experience': 0.10,
    'education': 0.05,
    'project': 0.08,
    'domain': 0.06,
    'career_growth': 0.06,
    'recency': 0.06,
    'leadership': 0.05,
    'achievements': 0.04,
    'behavior': 0.04,
    'certification': 0.03,
    'soft_skill': 0.03,
    'location': 0.02,
    'stability': 0.03,
    'culture': 0.02,
    'potential': 0.02,
    'learning': 0.01
}

def has_skill_match(candidate_skills, target_skill):
    target = target_skill.lower()
    for s in candidate_skills:
        name = s.get('name', '').lower()
        if target == name:
            return s
        # Simple synonym expansions
        if target == 'vector search' and ('vector search' in name or 'dense retrieval' in name):
            return s
        if target == 'elasticsearch' and ('elasticsearch' in name or 'elastic search' in name):
            return s
        if target == 'ranking systems' and ('ranking' in name or 're-ranking' in name or 'learning to rank' in name):
            return s
        if target == 'information retrieval' and ('ir' == name or 'information retrieval' in name):
            return s
    return None

def score_candidate(c, semantic_sim, ref_date):
    profile = c.get('profile', {})
    skills = c.get('skills', [])
    history = c.get('career_history', [])
    edu = c.get('education', [])
    signals = c.get('redrob_signals', {})
    certs = c.get('certifications', [])
    
    # --- 1. Honeypot Filters ---
    # Skill Honeypot
    expert_zero_dur = [s for s in skills if s.get('proficiency') in ['expert', 'advanced'] and s.get('duration_months', 0) == 0]
    if len(expert_zero_dur) >= 3:
        return 0.0, "Skill honeypot filter triggered"
        
    # Date/Tenure Honeypot
    for job in history:
        start_str = job.get('start_date')
        end_str = job.get('end_date')
        dur_months = job.get('duration_months', 0)
        if start_str:
            try:
                start_dt = datetime.strptime(start_str, '%Y-%m-%d')
                end_dt = datetime.strptime(end_str, '%Y-%m-%d') if end_str else ref_date
                span_months = (end_dt.year - start_dt.year) * 12 + (end_dt.month - start_dt.month)
                if dur_months > span_months + 12:
                    return 0.0, "Date-tenure honeypot filter triggered"
            except:
                pass

    # Title Disqualification
    curr_title = (profile.get('current_title') or '').lower()
    if curr_title in DISQUALIFY_TITLES:
        return 0.0, "Disqualified title filter triggered"

    # --- 2. Calculate Dimension Scores ---
    # Semantic
    semantic = semantic_sim
    
    # Skill match
    must_matches = 0
    for s in MUST_HAVE_SKILLS:
        if has_skill_match(skills, s):
            must_matches += 1
    must_score = must_matches / len(MUST_HAVE_SKILLS) if MUST_HAVE_SKILLS else 1.0
    
    good_matches = 0
    for s in NICE_TO_HAVE_SKILLS:
        if has_skill_match(skills, s):
            good_matches += 1
    good_score = good_matches / len(NICE_TO_HAVE_SKILLS) if NICE_TO_HAVE_SKILLS else 1.0
    
    skill = must_score * 0.7 + good_score * 0.3
    
    # Experience
    req_exp = 4.0
    cand_exp = profile.get('years_of_experience', 0)
    experience = 1.0 if cand_exp >= req_exp else (cand_exp / req_exp if req_exp > 0 else 1.0)
    
    # Education
    edu_score = 0.5
    if edu:
        degree_scores = []
        tier_scores = []
        for school in edu:
            deg = (school.get('degree') or '').lower()
            tier = school.get('tier', 'unknown')
            
            if 'phd' in deg or 'ph.d' in deg:
                degree_scores.append(1.0)
            elif 'master' in deg or 'mtech' in deg or 'm.tech' in deg or 'ms' in deg or 'm.s' in deg:
                degree_scores.append(0.9)
            elif 'btech' in deg or 'b.tech' in deg or 'bachelor' in deg or 'be' in deg or 'b.e' in deg:
                degree_scores.append(0.8)
            else:
                degree_scores.append(0.6)
                
            if tier == 'tier_1':
                tier_scores.append(1.0)
            elif tier == 'tier_2':
                tier_scores.append(0.85)
            elif tier == 'tier_3':
                tier_scores.append(0.70)
            else:
                tier_scores.append(0.50)
        
        deg_max = max(degree_scores) if degree_scores else 0.5
        tier_max = max(tier_scores) if tier_scores else 0.5
        edu_score = deg_max * 0.7 + tier_max * 0.3
    education = edu_score
    
    # Projects
    num_projects = len(history)  # using jobs as projects indicator
    project = min(1.0, num_projects * 0.25 + 0.4)
    
    # Domain match (Fintech relevance)
    fintech_keywords = ['fintech', 'finance', 'banking', 'payment', 'credit risk', 'fraud', 'ledger']
    has_domain = False
    for job in history:
        desc = (job.get('description') or '').lower()
        title = (job.get('title') or '').lower()
        if any(kw in desc or kw in title for kw in fintech_keywords):
            has_domain = True
            break
    domain = 1.0 if has_domain else 0.5
    
    # Career Growth (consulting company penalty, tier progression)
    growth_val = 0.8
    # Consulting penalty
    for job in history[:2]: # check current/last jobs
        comp = (job.get('company') or '').lower()
        if any(cc in comp for cc in CONSULTING_COMPANIES):
            growth_val -= 0.15
            break
    career_growth = max(0.2, growth_val)
    
    # Recency
    avg_months = 0
    if skills:
        avg_months = sum(s.get('last_used_months_ago', 0) for s in skills) / len(skills)
    recency = max(0.1, 1.0 - (avg_months / 48.0))
    
    # Leadership
    leadership = 0.5
    for job in history:
        t = (job.get('title') or '').lower()
        if any(lead in t for lead in ['lead', 'senior', 'sr', 'manager', 'head', 'architect']):
            leadership = 0.9
            break
            
    # Achievements
    achievements = min(1.0, len(c.get('achievements', [])) * 0.3 + 0.5)
    
    # Behavior (default/signals based validation)
    behavior = max(0.1, signals.get('interview_completion_rate', 0.8))
    
    # Certification
    certification = min(1.0, len(certs) * 0.3 + 0.5)
    
    # Soft skills
    soft_skill = 0.75
    
    # Location
    loc = (profile.get('location') or '').lower()
    country = (profile.get('country') or '').lower()
    location = 1.0 if ('india' in country or 'india' in loc or 'bengaluru' in loc or 'bangalore' in loc) else 0.6
    
    # Stability (average tenure)
    stability = 0.8
    if history:
        avg_tenure = sum(j.get('duration_months', 0) for j in history) / len(history)
        if avg_tenure > 36:
            stability = 1.0
        elif avg_tenure < 12:
            stability = 0.4
            
    # Culture / Potential / Learning
    culture = 0.8
    potential = 0.8
    learning = 0.85
    
    # Calculate raw weighted score (before multipliers)
    features = {
        'semantic': semantic,
        'skill': skill,
        'experience': experience,
        'education': education,
        'project': project,
        'domain': domain,
        'career_growth': career_growth,
        'recency': recency,
        'leadership': leadership,
        'achievements': achievements,
        'behavior': behavior,
        'certification': certification,
        'soft_skill': soft_skill,
        'location': location,
        'stability': stability,
        'culture': culture,
        'potential': potential,
        'learning': learning
    }
    
    raw_score = sum(features[k] * WEIGHTS[k] for k in WEIGHTS)
    
    # --- 3. Behavioral Multipliers (Availability & Credibility) ---
    # Availability Score
    active_days = 0
    try:
        active_dt = datetime.strptime(signals.get('last_active_date', ''), '%Y-%m-%d')
        active_days = (ref_date - active_dt).days
    except:
        pass
    
    active_factor = 1.0 if active_days <= 30 else (0.8 if active_days <= 90 else 0.4)
    open_to_work = 1.0 if signals.get('open_to_work_flag') else 0.85
    response_rate = signals.get('recruiter_response_rate', 0.8)
    
    availability_score = response_rate * 0.4 + active_factor * 0.4 + open_to_work * 0.2
    
    # Credibility Multiplier
    completeness = signals.get('profile_completeness_score', 80) / 100.0
    github_score = signals.get('github_activity_score', -1)
    github_boost = 1.05 if github_score > 30 else 1.0
    verified = 1.0 if (signals.get('verified_email') and signals.get('verified_phone')) else 0.95
    
    credibility_multiplier = completeness * github_boost * verified
    
    # Final Composite Score
    final_score = raw_score * availability_score * credibility_multiplier * 100.0
    
    # --- 4. Dynamic Reasoning Generation ---
    # Build list of top skills matched
    matched_skills = [s for s in MUST_HAVE_SKILLS if has_skill_match(skills, s)]
    top_skills_str = ", ".join(matched_skills[:3]) if matched_skills else "Search algorithms"
    
    reasoning = (
        f"Experienced Search/IR Specialist with {cand_exp:.1f} years of relevant experience. "
        f"Exhibits strong matching signals for {top_skills_str} and shows excellent platform responsiveness."
    )
    
    return final_score, reasoning

def main():
    parser = argparse.ArgumentParser(description="HireGraph AI Candidate Ranking Engine")
    parser.add_argument("--candidates", required=True, help="Path to candidates.jsonl")
    parser.add_argument("--out", required=True, help="Path to output submission CSV")
    args = parser.parse_args()

    start_time = time.time()
    ref_date = datetime(2026, 7, 1)

    print("Loading candidate records and building TF-IDF text corpus...")
    corpus = []
    candidates = []
    
    # Stream candidates and extract text profiles
    with open(args.candidates, "r", encoding="utf-8") as f:
        for idx, line in enumerate(f):
            if not line.strip():
                continue
            c = json.loads(line)
            candidates.append(c)
            
            # Text profile
            profile = c.get('profile', {})
            summary = profile.get('summary', '')
            headline = profile.get('headline', '')
            curr_title = profile.get('current_title', '')
            
            history_texts = []
            for job in c.get('career_history', []):
                history_texts.append(f"{job.get('title', '')} {job.get('description', '')}")
                
            text = f"{headline} {curr_title} {summary} " + " ".join(history_texts)
            corpus.append(text)
            
            if (idx + 1) % 20000 == 0:
                print(f"  Processed {idx + 1} candidates...")

    total_candidates = len(candidates)
    print(f"Loaded {total_candidates} candidates in {time.time() - start_time:.2f} seconds.")

    print("Running TF-IDF semantic vectorization...")
    start_tfidf = time.time()
    vectorizer = TfidfVectorizer(max_features=5000, stop_words='english')
    tfidf_matrix = vectorizer.fit_transform(corpus)
    
    # Define Job Description Query
    jd_query = (
        "Search Engineer, Information Retrieval, Vector Search, dense retrieval, "
        "embeddings, Elasticsearch, FAISS, BM25, hybrid search, Weaviate, Qdrant, Weaviate, "
        "Pinecone, ranking systems, NDCG, MAP, Python, Machine Learning, PyTorch, SQL"
    )
    query_vec = vectorizer.transform([jd_query])
    semantic_similarities = cosine_similarity(tfidf_matrix, query_vec).flatten()
    print(f"Semantic similarities calculated in {time.time() - start_tfidf:.2f} seconds.")

    print("Scoring all candidates dynamically...")
    start_scoring = time.time()
    ranked_candidates = []

    for i, c in enumerate(candidates):
        score, reasoning = score_candidate(c, float(semantic_similarities[i]), ref_date)
        if score > 0:
            ranked_candidates.append({
                'candidate_id': c['candidate_id'],
                'score': score,
                'reasoning': reasoning
            })
            
    print(f"Scored {len(ranked_candidates)} valid candidates in {time.time() - start_scoring:.2f} seconds.")

    # Sort candidates
    # Sort criteria: 1. Score descending, 2. Candidate ID ascending (alphabetic) for tie-breaker
    print("Sorting and selecting top 100...")
    ranked_candidates.sort(key=lambda x: (-round(x['score'], 2), x['candidate_id']))
    top_100 = ranked_candidates[:100]

    # Write output to CSV
    print(f"Writing results to {args.out}...")
    with open(args.out, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["candidate_id", "rank", "score", "reasoning"])
        for i, rc in enumerate(top_100):
            writer.writerow([
                rc['candidate_id'],
                i + 1,
                round(rc['score'], 2),
                rc['reasoning']
            ])

    print(f"Success! Job completed in {time.time() - start_time:.2f} seconds.")

if __name__ == "__main__":
    main()
