// ============================================================
// VoiceHire — Local Matching Engine
// ============================================================
// Matches workers to jobs based on multiple factors:
// - Skill compatibility
// - Geographic proximity
// - Availability
// - Wage compatibility
// - Experience relevance
//
// New workers are NOT penalized — experience has diminishing
// returns, and rating weight is capped to prevent exclusion.

import type { Job, Worker, MatchResult, MatchReason } from '../types/index.ts';

// Skill synonyms for fuzzy matching
const SKILL_SYNONYMS: Record<string, string[]> = {
  wiring: ['electrical wiring', 'house wiring', 'wiring'],
  plumbing: ['pipe fitting', 'plumbing', 'leak repair'],
  painting: ['interior painting', 'exterior painting', 'wall painting'],
  cleaning: ['house cleaning', 'deep cleaning', 'kitchen cleaning'],
  carpentry: ['furniture making', 'woodwork', 'cupboard work'],
  decoration: ['wedding decoration', 'event setup', 'stage decoration'],
};

// Known localities in Chittoor district with rough distance groups
const LOCALITY_DISTANCES: Record<string, Record<string, number>> = {
  'chittoor town': { 'chittoor town': 0, 'tirupati road, chittoor': 3, 'kuppam': 45, 'palamaner': 55, 'puttur': 70, 'madanapalle': 90 },
  'tirupati road, chittoor': { 'chittoor town': 3, 'tirupati road, chittoor': 0, 'kuppam': 48, 'palamaner': 58, 'puttur': 73, 'madanapalle': 93 },
  'kuppam': { 'chittoor town': 45, 'tirupati road, chittoor': 48, 'kuppam': 0, 'palamaner': 35, 'puttur': 85, 'madanapalle': 110 },
  'palamaner': { 'chittoor town': 55, 'tirupati road, chittoor': 58, 'kuppam': 35, 'palamaner': 0, 'puttur': 95, 'madanapalle': 60 },
  'puttur': { 'chittoor town': 70, 'tirupati road, chittoor': 73, 'kuppam': 85, 'puttur': 0, 'palamaner': 95, 'madanapalle': 130 },
  'madanapalle': { 'chittoor town': 90, 'tirupati road, chittoor': 93, 'kuppam': 110, 'palamaner': 60, 'puttur': 130, 'madanapalle': 0 },
};

function estimateDistance(loc1: string, loc2: string): number {
  const l1 = loc1.toLowerCase().trim();
  const l2 = loc2.toLowerCase().trim();

  // Exact match
  if (l1 === l2) return 0;

  // Check known distances
  for (const [key, distances] of Object.entries(LOCALITY_DISTANCES)) {
    if (l1.includes(key) || key.includes(l1)) {
      for (const [key2, dist] of Object.entries(distances)) {
        if (l2.includes(key2) || key2.includes(l2)) {
          return dist;
        }
      }
    }
  }

  // If both contain "chittoor", they're probably nearby
  if (l1.includes('chittoor') && l2.includes('chittoor')) return 5;

  // Unknown — assume moderate distance
  return 50;
}

function computeSkillScore(worker: Worker, job: Job): { score: number; detail: string } {
  const jobWords = [
    job.title.toLowerCase(),
    job.description.toLowerCase(),
    job.requirements.toLowerCase(),
  ].join(' ');

  let matched = 0;
  const matchedSkills: string[] = [];

  for (const skill of worker.skills) {
    const skillLower = skill.toLowerCase();
    if (jobWords.includes(skillLower)) {
      matched++;
      matchedSkills.push(skill);
      continue;
    }
    // Check synonyms
    for (const synonyms of Object.values(SKILL_SYNONYMS)) {
      if (synonyms.some((s) => skillLower.includes(s) || s.includes(skillLower))) {
        if (synonyms.some((s) => jobWords.includes(s))) {
          matched++;
          matchedSkills.push(skill);
          break;
        }
      }
    }
  }

  // Profession match is a strong signal
  const professionMatch = worker.profession === job.category;

  const baseScore = professionMatch ? 60 : 0;
  const skillScore = worker.skills.length > 0 ? (matched / worker.skills.length) * 40 : 0;
  const total = Math.min(baseScore + skillScore, 100);

  const detail = professionMatch
    ? matchedSkills.length > 0
      ? `Profession match + skills: ${matchedSkills.join(', ')}`
      : 'Profession matches job category'
    : matchedSkills.length > 0
      ? `Matching skills: ${matchedSkills.join(', ')}`
      : 'No direct skill match';

  return { score: total, detail };
}

function computeProximityScore(worker: Worker, job: Job): { score: number; detail: string } {
  const distance = estimateDistance(worker.location, job.location);

  if (distance <= worker.serviceRadius) {
    const score = Math.max(100 - distance * 2, 60);
    return {
      score,
      detail: distance === 0
        ? 'Same locality'
        : `~${distance}km away (within ${worker.serviceRadius}km service radius)`,
    };
  }

  // Outside service radius — steep penalty
  const overshoot = distance - worker.serviceRadius;
  const score = Math.max(40 - overshoot, 0);
  return {
    score,
    detail: `~${distance}km away (outside ${worker.serviceRadius}km service radius)`,
  };
}

function computeAvailabilityScore(worker: Worker): { score: number; detail: string } {
  switch (worker.availability) {
    case 'available':
      return { score: 100, detail: 'Currently available for work' };
    case 'busy':
      return { score: 40, detail: 'Currently busy — may be available later' };
    case 'unavailable':
      return { score: 0, detail: 'Not currently available' };
  }
}

function computeWageScore(worker: Worker, job: Job): { score: number; detail: string } {
  if (job.budget <= 0) {
    return { score: 70, detail: 'Budget not specified' };
  }

  const ratio = worker.minimumWage / job.budget;

  if (ratio <= 0.5) {
    return { score: 95, detail: `₹${worker.minimumWage}/day — well within ₹${job.budget} budget` };
  }
  if (ratio <= 0.8) {
    return { score: 85, detail: `₹${worker.minimumWage}/day — within ₹${job.budget} budget` };
  }
  if (ratio <= 1.0) {
    return { score: 70, detail: `₹${worker.minimumWage}/day — close to ₹${job.budget} budget` };
  }
  if (ratio <= 1.3) {
    return { score: 40, detail: `₹${worker.minimumWage}/day — slightly above ₹${job.budget} budget` };
  }
  return { score: 10, detail: `₹${worker.minimumWage}/day — above ₹${job.budget} budget` };
}

function computeExperienceScore(worker: Worker): { score: number; detail: string } {
  // Diminishing returns: 0–3 years = growing, 3–10 = strong, 10+ = capped
  // This prevents new workers from being completely excluded
  const years = worker.yearsExperience;

  if (years >= 10) {
    return { score: 90, detail: `${years} years — highly experienced` };
  }
  if (years >= 5) {
    return { score: 75, detail: `${years} years — experienced` };
  }
  if (years >= 2) {
    return { score: 55, detail: `${years} years — growing experience` };
  }
  return { score: 35, detail: `${years} year(s) — new but learning` };
}

// Weight configuration
const WEIGHTS = {
  skill: 0.30,
  proximity: 0.25,
  availability: 0.20,
  wage: 0.15,
  experience: 0.10,
};

export function matchWorkersToJob(job: Job, workers?: Worker[]): MatchResult[] {
  const allWorkers = workers ?? ([] as Worker[]);

  const results: MatchResult[] = allWorkers.map((worker) => {
    const skill = computeSkillScore(worker, job);
    const proximity = computeProximityScore(worker, job);
    const availability = computeAvailabilityScore(worker);
    const wage = computeWageScore(worker, job);
    const experience = computeExperienceScore(worker);

    const reasons: MatchReason[] = [
      { factor: 'skill', label: 'Skill Match', score: skill.score, detail: skill.detail },
      { factor: 'proximity', label: 'Location', score: proximity.score, detail: proximity.detail },
      { factor: 'availability', label: 'Availability', score: availability.score, detail: availability.detail },
      { factor: 'wage', label: 'Budget Fit', score: wage.score, detail: wage.detail },
      { factor: 'experience', label: 'Experience', score: experience.score, detail: experience.detail },
    ];

    const totalScore = Math.round(
      skill.score * WEIGHTS.skill +
      proximity.score * WEIGHTS.proximity +
      availability.score * WEIGHTS.availability +
      wage.score * WEIGHTS.wage +
      experience.score * WEIGHTS.experience
    );

    return {
      workerId: worker.id,
      score: totalScore,
      reasons,
    };
  });

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results;
}

export function matchJobsToWorker(worker: Worker, jobs?: Job[]): MatchResult[] {
  const allJobs = jobs ?? ([] as Job[]);

  return allJobs
    .filter((j) => j.status === 'open')
    .map((job) => {
      const skill = computeSkillScore(worker, job);
      const proximity = computeProximityScore(worker, job);
      const wage = computeWageScore(worker, job);

      const reasons: MatchReason[] = [
        { factor: 'skill', label: 'Skill Match', score: skill.score, detail: skill.detail },
        { factor: 'proximity', label: 'Location', score: proximity.score, detail: proximity.detail },
        { factor: 'wage', label: 'Budget Fit', score: wage.score, detail: wage.detail },
      ];

      const score = Math.round(
        skill.score * 0.45 + proximity.score * 0.35 + wage.score * 0.20
      );

      return { workerId: job.id, score, reasons }; // reuse workerId field for jobId
    })
    .sort((a, b) => b.score - a.score);
}

export function getMatchLabel(score: number): { text: string; color: string } {
  if (score >= 80) return { text: 'Excellent Match', color: 'text-primary-700 bg-primary-100' };
  if (score >= 60) return { text: 'Good Match', color: 'text-primary-600 bg-primary-50' };
  if (score >= 40) return { text: 'Fair Match', color: 'text-accent-amber bg-accent-amber-light' };
  return { text: 'Low Match', color: 'text-gray-500 bg-gray-100' };
}
