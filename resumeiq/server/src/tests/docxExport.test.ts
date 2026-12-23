import { describe, expect, it } from 'vitest';
import { generateResumeDocx } from '../services/docxExport.js';

describe('generateResumeDocx', () => {
  it('generates a valid DOCX buffer for all 5 professional templates', async () => {
    const templates = ['ats', 'modern', 'minimal', 'executive', 'tech'] as const;

    for (const template of templates) {
      const buffer = await generateResumeDocx({
        title: `${template} Test Resume`,
        template,
        profile: {
          fullName: 'Alex Morgan',
          headline: 'Senior Full Stack Engineer',
          email: 'alex.morgan@example.com',
          phone: '+1 (555) 234-5678',
          location: 'San Francisco, CA',
          linkedin: 'https://linkedin.com/in/alexmorgan',
          github: 'https://github.com/alexmorgan',
          website: 'https://alexmorgan.dev'
        },
        summary: 'Accomplished software engineer with 8+ years building distributed cloud systems and intuitive user interfaces.',
        skills: ['TypeScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Docker', 'AWS', 'GraphQL'],
        education: [
          {
            school: 'University of California, Berkeley',
            degree: 'B.S. in Computer Science',
            dates: '2016 – 2020',
            location: 'Berkeley, CA',
            details: 'Dean’s Honor List, Cum Laude'
          }
        ],
        experience: [
          {
            company: 'Stripe Innovations',
            role: 'Lead Frontend Engineer',
            dates: '2022 – Present',
            location: 'San Francisco, CA',
            bullets: [
              'Architected design system adopted by 45+ product teams across the organization.',
              'Spearheaded performance optimization reducing initial bundle size by 42%.'
            ]
          }
        ],
        projects: [
          {
            name: 'ResumeIQ Cloud',
            role: 'Lead Architect',
            link: 'https://github.com/example/resumeiq',
            dates: '2024',
            description: 'AI-assisted resume optimizer with automated AST parsing and ATS heuristics.',
            bullets: ['Processed over 100,000 document extractions with sub-second latency.']
          }
        ]
      });

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.length).toBeGreaterThan(5000);
      // Valid zip/docx signature (PK\x03\x04)
      expect(buffer[0]).toBe(0x50);
      expect(buffer[1]).toBe(0x4B);
    }
  });

  it('handles empty or minimal resume data gracefully without throwing', async () => {
    const buffer = await generateResumeDocx({
      title: 'Minimal Resume',
      template: 'ats'
    });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
