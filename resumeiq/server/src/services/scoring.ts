export type ScoreCategory = {
  name: string;
  score: number;
  max: number;
  feedback: string;
  tips?: string[];
  status?: 'strong' | 'moderate' | 'needs-work';
};

export interface ResumeAnalysisResult {
  score: number;
  categories: ScoreCategory[];
  matchedKeywords: string[];
  missingKeywords: string[];
  keywordOverlapPercentage?: number;
  actionVerbsFound: string[];
  metricsFound: string[];
  disclaimer: string;
}

const STOP_WORDS = new Set([
  'and', 'the', 'with', 'for', 'you', 'your', 'our', 'are', 'will', 'from',
  'this', 'that', 'have', 'has', 'job', 'role', 'about', 'must', 'should',
  'would', 'could', 'their', 'them', 'they', 'been', 'being', 'each', 'more',
  'some', 'such', 'into', 'over', 'after', 'than', 'under', 'also', 'what',
  'work', 'team', 'ability', 'years', 'experience', 'candidate', 'ideal',
  'in', 'of', 'to', 'on', 'at', 'by', 'as', 'an', 'or', 'is', 'it', 'be',
  'all', 'any', 'who', 'how', 'when', 'where', 'why', 'can', 'not', 'but'
]);

const ACTION_VERBS = [
  'architected', 'spearheaded', 'engineered', 'orchestrated', 'streamlined',
  'optimized', 'scaled', 'delivered', 'implemented', 'managed', 'led',
  'developed', 'built', 'designed', 'automated', 'resolved', 'mentored',
  'accelerated', 'increased', 'reduced', 'negotiated', 'deployed', 'launched',
  'created', 'executed', 'formulated', 'overhauled', 'modernized', 'pioneered'
];

export function scoreResume(text: string, jobDescription = ''): ResumeAnalysisResult {
  const normalized = text.toLowerCase();
  const words = normalized.match(/[a-z0-9+#.]+/g) || [];
  const charLength = text.trim().length;

  // 1. ATS Readability & Text Extraction
  const atsReadabilityScore = Math.min(20, charLength > 300 ? 20 : Math.round(charLength / 15));
  const atsCategory: ScoreCategory = {
    name: 'ATS readability',
    score: atsReadabilityScore,
    max: 20,
    status: atsReadabilityScore >= 18 ? 'strong' : atsReadabilityScore >= 12 ? 'moderate' : 'needs-work',
    feedback: charLength > 300
      ? 'Clean, selectable text successfully extracted with adequate content length.'
      : 'Extracted text is brief. Ensure your resume has at least 300 characters of selectable text and avoids flat flattened images.',
    tips: [
      'Use standard single-column or clean sections so ATS parsers do not scramble your chronology.',
      'Ensure contact info and section headings are plain selectable text, not images or vector outlines.'
    ]
  };

  // 2. Keyword Alignment & Job Matching
  const resumeKeywordTokens = new Set(
    (normalized.match(/[a-z][a-z0-9+#.]{2,}/g) || []).filter(w => !STOP_WORDS.has(w))
  );

  let matchedKeywords: string[] = [];
  let missingKeywords: string[] = [];
  let keywordOverlap = 0;
  let skillsScore = 0;
  let skillsFeedback = '';

  if (jobDescription.trim()) {
    const rawJobWords = (jobDescription.toLowerCase().match(/[a-z][a-z0-9+#.]{1,}/g) || [])
      .map(w => w.replace(/[.,;:!?)]+$/, ''))
      .filter(w => w.length >= 2 && !STOP_WORDS.has(w));
    const uniqueJobWords = [...new Set(rawJobWords)];

    matchedKeywords = uniqueJobWords.filter(w => normalized.includes(w));
    missingKeywords = uniqueJobWords.filter(w => !normalized.includes(w)).slice(0, 30);

    const totalJobKeywords = Math.max(1, uniqueJobWords.length);
    keywordOverlap = Math.round((matchedKeywords.length / totalJobKeywords) * 100);
    skillsScore = Math.min(25, Math.round((matchedKeywords.length / totalJobKeywords) * 25));

    skillsFeedback = `${keywordOverlap}% keyword match against the target job description (${matchedKeywords.length} of ${uniqueJobWords.length} terms matched).`;
  } else {
    // General keyword diversity heuristic
    const longWords = [...resumeKeywordTokens].filter(w => w.length > 3);
    skillsScore = Math.min(25, Math.round(longWords.length / 8));
    skillsFeedback = 'General keyword diversity estimate. For tailored ATS analysis, provide a specific job description.';
  }

  const skillsCategory: ScoreCategory = {
    name: 'Skills and keywords',
    score: skillsScore,
    max: 25,
    status: skillsScore >= 18 ? 'strong' : skillsScore >= 12 ? 'moderate' : 'needs-work',
    feedback: skillsFeedback,
    tips: missingKeywords.length > 0
      ? [`Consider reviewing top missing keywords: ${missingKeywords.slice(0, 5).join(', ')}. If you possess genuine experience in these, incorporate them truthfully.`]
      : ['Maintain honest representation of your technical stack and tool proficiencies.']
  };

  // 3. Action Verbs & Leadership Phrasing
  const foundVerbs = ACTION_VERBS.filter(v => new RegExp(`\\b${v}\\b`, 'i').test(normalized));
  const experienceScore = Math.min(20, foundVerbs.length * 2);
  const experienceCategory: ScoreCategory = {
    name: 'Experience and achievements',
    score: experienceScore,
    max: 20,
    status: experienceScore >= 16 ? 'strong' : experienceScore >= 10 ? 'moderate' : 'needs-work',
    feedback: foundVerbs.length > 0
      ? `Found ${foundVerbs.length} strong action verbs (${foundVerbs.slice(0, 5).join(', ')}${foundVerbs.length > 5 ? '…' : ''}).`
      : 'Action verbs are limited. Begin bullet points with strong power verbs rather than passive phrases like "responsible for".',
    tips: [
      'Use active verbs: "Architected", "Engineered", "Optimized", "Spearheaded".',
      'Follow the XYZ / STAR formula: Accomplished [X] as measured by [Y] by doing [Z].'
    ]
  };

  // 4. Structure & Completeness
  const standardSections = ['education', 'experience', 'skills', 'project'];
  const sectionsFound = standardSections.filter(s => normalized.includes(s));
  const structureScore = Math.min(15, sectionsFound.length * 3);
  const structureCategory: ScoreCategory = {
    name: 'Structure and completeness',
    score: structureScore,
    max: 15,
    status: structureScore >= 12 ? 'strong' : structureScore >= 8 ? 'moderate' : 'needs-work',
    feedback: sectionsFound.length === standardSections.length
      ? 'All four foundational resume sections (Experience, Education, Skills, Projects) detected.'
      : `Missing clear section markers for: ${standardSections.filter(s => !sectionsFound.includes(s)).join(', ')}.`,
    tips: [
      'Standard headings make it easy for both ATS software and human recruiters to skim within 6 seconds.'
    ]
  };

  // 5. Professional Summary
  const hasSummary = /\b(summary|objective|profile|about me)\b/.test(normalized);
  const summaryScore = hasSummary ? 10 : 0;
  const summaryCategory: ScoreCategory = {
    name: 'Professional summary',
    score: summaryScore,
    max: 10,
    status: summaryScore >= 8 ? 'strong' : 'needs-work',
    feedback: hasSummary
      ? 'Dedicated summary or profile section located.'
      : 'No professional summary section detected. A concise 2-3 sentence overview hooks recruiter attention.',
    tips: [
      'Summarize your years of experience, primary domain, and signature achievement in 2-4 sentences.'
    ]
  };

  // 6. Quantifiable Metrics & Clarity
  const metricMatches = normalized.match(/\b(\d+%\b|\$\d+[\d,.]*(?:k|m|b)?\b|\b\d+x\b|\b\d+[\d,.]*\+?\s*(?:users|clients|teams|services|requests|transactions|projects|engineers|customers))/gi) || [];
  const metricsFound = [...new Set(metricMatches)].slice(0, 8);
  const metricsScore = metricsFound.length >= 3 ? 10 : metricsFound.length >= 1 ? 6 : words.length > 100 ? 4 : 2;

  const clarityCategory: ScoreCategory = {
    name: 'Grammar and clarity',
    score: metricsScore,
    max: 10,
    status: metricsScore >= 8 ? 'strong' : metricsScore >= 5 ? 'moderate' : 'needs-work',
    feedback: metricsFound.length > 0
      ? `Found ${metricsFound.length} measurable metrics or scale signals (${metricsFound.slice(0, 3).join(', ')}).`
      : 'Few quantifiable metrics detected. Where truthful, quantify impact with scale, speed improvements, or percentages.',
    tips: [
      'Add truthful metrics where available (e.g., "reduced query latency by 40%", "supported 15,000 active users").',
      'Proofread final resume text for consistency and clarity.'
    ]
  };

  const categories: ScoreCategory[] = [
    atsCategory,
    skillsCategory,
    experienceCategory,
    structureCategory,
    summaryCategory,
    clarityCategory
  ];

  const totalScore = Math.min(100, categories.reduce((sum, c) => sum + c.score, 0));

  return {
    score: totalScore,
    categories,
    matchedKeywords,
    missingKeywords,
    keywordOverlapPercentage: keywordOverlap,
    actionVerbsFound: foundVerbs,
    metricsFound,
    disclaimer: 'This is a heuristic score created by ResumeIQ, not a score from an ATS vendor and not a prediction of hiring outcomes.'
  };
}
