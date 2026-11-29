// ============================================================
// VoiceHire — Objective Hirer Worker Evaluation & Comparison
// Evaluates suitability & compares workers strictly from real
// profile, portfolio, availability, and rating data.
// ============================================================

import type { Language, Profession, Worker } from '../types/index.ts';
import {
  localizeAvailability,
  localizeProfession,
  localizeWorker,
} from './contentLocalizer.ts';
import { formatRupeesForLang } from '../assistant/i18nReplies.ts';

export interface WorkerEvaluationSummary {
  suitabilityNote: string;
  missingFields: string[];
  portfolioCount: number;
}

export function evaluateWorkerProfile(
  rawWorker: Worker,
  lang: Language,
  targetProfession?: Profession
): WorkerEvaluationSummary {
  const w = localizeWorker(rawWorker, lang);
  const portfolioCount = rawWorker.portfolio?.length ?? 0;

  const missingFields: string[] = [];
  if (!rawWorker.profilePhotoUrl) missingFields.push('profile photo');
  if (portfolioCount === 0) missingFields.push('work portfolio');
  if (!rawWorker.minimumWage) missingFields.push('daily rate');
  if (!rawWorker.introduction.trim()) missingFields.push('introduction');

  const profLabel = localizeProfession(w.profession, lang);
  const availLabel = localizeAvailability(w.availability, lang);
  const wageText = formatRupeesForLang(w.minimumWage, lang);

  const matchesTrade = !targetProfession || rawWorker.profession === targetProfession;
  const tradeClause = matchesTrade
    ? `${w.name} lists ${profLabel} with ${w.yearsExperience} years of experience (${w.skills.slice(0, 3).join(', ')})`
    : `${w.name} is listed as ${profLabel} rather than ${localizeProfession(targetProfession, lang)}`;

  const portfolioClause =
    portfolioCount > 0
      ? `, ${portfolioCount} portfolio project${portfolioCount > 1 ? 's' : ''}`
      : ', no portfolio photos uploaded yet';

  const suitabilityNote = `${tradeClause}${portfolioClause}, rate ${wageText}/day, currently ${availLabel}.`;

  return {
    suitabilityNote,
    missingFields,
    portfolioCount,
  };
}

export function compareTwoWorkers(
  rawA: Worker,
  rawB: Worker,
  lang: Language
): string {
  const a = localizeWorker(rawA, lang);
  const b = localizeWorker(rawB, lang);
  const aPf = rawA.portfolio?.length ?? 0;
  const bPf = rawB.portfolio?.length ?? 0;

  const expWinner =
    a.yearsExperience > b.yearsExperience
      ? `${a.name} has more experience (${a.yearsExperience} vs ${b.yearsExperience} yrs)`
      : b.yearsExperience > a.yearsExperience
        ? `${b.name} has more experience (${b.yearsExperience} vs ${a.yearsExperience} yrs)`
        : `both have ${a.yearsExperience} years of experience`;

  const wageWinner =
    a.minimumWage < b.minimumWage
      ? `${a.name} has a lower daily rate (${formatRupeesForLang(a.minimumWage, lang)} vs ${formatRupeesForLang(b.minimumWage, lang)})`
      : b.minimumWage < a.minimumWage
        ? `${b.name} has a lower daily rate (${formatRupeesForLang(b.minimumWage, lang)} vs ${formatRupeesForLang(a.minimumWage, lang)})`
        : `both charge ${formatRupeesForLang(a.minimumWage, lang)} per day`;

  const pfNote =
    aPf !== bPf
      ? `; portfolio projects: ${a.name} (${aPf}), ${b.name} (${bPf})`
      : '';

  return `Comparison: ${expWinner}; ${wageWinner}; ratings: ${a.name} ${a.rating}★ vs ${b.name} ${b.rating}★${pfNote}.`;
}
