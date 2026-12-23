import { describe, expect, it } from 'vitest';
import { scoreResume } from '../services/scoring.js';

describe('scoreResume', () => {
  it('returns a bounded score and transparent disclaimer', () => {
    const result = scoreResume('Professional Summary\nSkills\nEducation\nExperience\nProjects\nBuilt a web app.');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.categories).toHaveLength(6);
    expect(result.disclaimer).toContain('not a score from an ATS vendor');
  });
  it('finds missing keywords from a job description', () => {
    const result = scoreResume('React developer with JavaScript skills.', 'React, Node.js, MongoDB, Docker');
    expect(result.missingKeywords).toContain('mongodb');
  });
});
