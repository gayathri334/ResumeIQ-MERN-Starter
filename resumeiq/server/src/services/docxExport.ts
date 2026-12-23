import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  convertInchesToTwip
} from 'docx';

export interface ResumeExportData {
  title?: string;
  template?: string;
  profile?: {
    fullName?: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  summary?: string;
  skills?: string[];
  education?: Array<string | {
    school?: string;
    degree?: string;
    dates?: string;
    location?: string;
    details?: string;
  }>;
  experience?: Array<{
    company?: string;
    role?: string;
    dates?: string;
    location?: string;
    bullets?: string[];
  }>;
  projects?: Array<string | {
    name?: string;
    role?: string;
    link?: string;
    dates?: string;
    description?: string;
    bullets?: string[];
  }>;
}

export async function generateResumeDocx(resume: ResumeExportData): Promise<Buffer> {
  const profile = resume.profile || {};
  const isAts = resume.template === 'ats';
  const isModern = resume.template === 'modern';
  const isExecutive = resume.template === 'executive';
  const isTech = resume.template === 'tech';

  // Template accent color
  let accentColor = '2563EB'; // default blue
  if (isAts) accentColor = '1F2937'; // charcoal/black for ATS
  else if (isModern) accentColor = '0D9488'; // teal
  else if (isExecutive) accentColor = '4F46E5'; // indigo
  else if (isTech) accentColor = '7C3AED'; // violet

  const paragraphs: Paragraph[] = [];

  // Header - Full Name
  paragraphs.push(
    new Paragraph({
      alignment: isAts || isModern ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: profile.fullName || resume.title || 'Untitled Resume',
          bold: true,
          size: 32, // 16pt
          color: accentColor,
          font: isAts ? 'Times New Roman' : 'Calibri'
        })
      ]
    })
  );

  // Headline
  if (profile.headline) {
    paragraphs.push(
      new Paragraph({
        alignment: isAts || isModern ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({
            text: profile.headline,
            bold: !isAts,
            italics: isAts,
            size: 22, // 11pt
            color: '4B5563',
            font: isAts ? 'Times New Roman' : 'Calibri'
          })
        ]
      })
    );
  }

  // Contact line
  const contacts = [
    profile.email,
    profile.phone,
    profile.location,
    profile.linkedin,
    profile.github,
    profile.website
  ].filter(Boolean);

  if (contacts.length > 0) {
    paragraphs.push(
      new Paragraph({
        alignment: isAts || isModern ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 0, after: 200 },
        children: [
          new TextRun({
            text: contacts.join('  •  '),
            size: 18, // 9pt
            color: '6B7280',
            font: isAts ? 'Times New Roman' : 'Calibri'
          })
        ]
      })
    );
  }

  // Helper for Section Headings
  const createSectionHeader = (title: string) => {
    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 80 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 6,
          color: accentColor,
          space: 4
        }
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: 22, // 11pt
          color: accentColor,
          font: isAts ? 'Times New Roman' : 'Calibri'
        })
      ]
    });
  };

  // Professional Summary
  if (resume.summary && resume.summary.trim()) {
    paragraphs.push(createSectionHeader('Professional Summary'));
    paragraphs.push(
      new Paragraph({
        spacing: { before: 60, after: 120 },
        children: [
          new TextRun({
            text: resume.summary.trim(),
            size: 20, // 10pt
            font: isAts ? 'Times New Roman' : 'Calibri',
            color: '1F2937'
          })
        ]
      })
    );
  }

  // Skills
  if (resume.skills && resume.skills.length > 0) {
    paragraphs.push(createSectionHeader('Core Skills & Competencies'));
    paragraphs.push(
      new Paragraph({
        spacing: { before: 60, after: 120 },
        children: [
          new TextRun({
            text: resume.skills.join('  •  '),
            size: 20,
            font: isAts ? 'Times New Roman' : 'Calibri',
            color: '1F2937'
          })
        ]
      })
    );
  }

  // Work Experience
  if (resume.experience && resume.experience.length > 0) {
    paragraphs.push(createSectionHeader('Work Experience'));
    for (const exp of resume.experience) {
      if (!exp.company && !exp.role) continue;

      const headerRuns: TextRun[] = [];
      if (exp.role) {
        headerRuns.push(
          new TextRun({
            text: exp.role,
            bold: true,
            size: 21,
            color: '111827',
            font: isAts ? 'Times New Roman' : 'Calibri'
          })
        );
      }
      if (exp.company) {
        headerRuns.push(
          new TextRun({
            text: exp.role ? `  —  ${exp.company}` : exp.company,
            italics: true,
            size: 20,
            color: '374151',
            font: isAts ? 'Times New Roman' : 'Calibri'
          })
        );
      }

      const metaRuns: string[] = [];
      if (exp.dates) metaRuns.push(exp.dates);
      if (exp.location) metaRuns.push(exp.location);

      if (metaRuns.length > 0) {
        headerRuns.push(
          new TextRun({
            text: ` (${metaRuns.join(', ')})`,
            size: 18,
            color: '6B7280',
            font: isAts ? 'Times New Roman' : 'Calibri'
          })
        );
      }

      paragraphs.push(
        new Paragraph({
          spacing: { before: 120, after: 40 },
          children: headerRuns
        })
      );

      // Bullets
      if (exp.bullets && exp.bullets.length > 0) {
        for (const bullet of exp.bullets) {
          if (!bullet || !bullet.trim()) continue;
          paragraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 20, after: 30 },
              children: [
                new TextRun({
                  text: bullet.trim(),
                  size: 19,
                  font: isAts ? 'Times New Roman' : 'Calibri',
                  color: '374151'
                })
              ]
            })
          );
        }
      }
    }
  }

  // Education
  if (resume.education && resume.education.length > 0) {
    paragraphs.push(createSectionHeader('Education'));
    for (const edu of resume.education) {
      if (!edu) continue;
      if (typeof edu === 'string') {
        paragraphs.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: edu.trim(),
                size: 20,
                font: isAts ? 'Times New Roman' : 'Calibri',
                color: '1F2937'
              })
            ]
          })
        );
      } else {
        const titleParts = [edu.degree, edu.school].filter(Boolean).join('  —  ');
        const metaParts = [edu.dates, edu.location].filter(Boolean).join(', ');
        paragraphs.push(
          new Paragraph({
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: titleParts || 'Degree',
                bold: true,
                size: 20,
                color: '111827',
                font: isAts ? 'Times New Roman' : 'Calibri'
              }),
              ...(metaParts ? [
                new TextRun({
                  text: ` (${metaParts})`,
                  size: 18,
                  color: '6B7280',
                  font: isAts ? 'Times New Roman' : 'Calibri'
                })
              ] : [])
            ]
          })
        );
        if (edu.details && edu.details.trim()) {
          paragraphs.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { before: 20, after: 30 },
              children: [
                new TextRun({
                  text: edu.details.trim(),
                  size: 19,
                  color: '4B5563',
                  font: isAts ? 'Times New Roman' : 'Calibri'
                })
              ]
            })
          );
        }
      }
    }
  }

  // Projects
  if (resume.projects && resume.projects.length > 0) {
    paragraphs.push(createSectionHeader('Key Projects'));
    for (const proj of resume.projects) {
      if (!proj) continue;
      if (typeof proj === 'string') {
        paragraphs.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: proj.trim(),
                size: 20,
                font: isAts ? 'Times New Roman' : 'Calibri',
                color: '1F2937'
              })
            ]
          })
        );
      } else {
        const titleParts = [proj.name, proj.role].filter(Boolean).join('  —  ');
        const metaParts = [proj.dates, proj.link].filter(Boolean).join('  •  ');
        paragraphs.push(
          new Paragraph({
            spacing: { before: 100, after: 30 },
            children: [
              new TextRun({
                text: titleParts || 'Project',
                bold: true,
                size: 20,
                color: '111827',
                font: isAts ? 'Times New Roman' : 'Calibri'
              }),
              ...(metaParts ? [
                new TextRun({
                  text: `  [${metaParts}]`,
                  size: 18,
                  color: '6B7280',
                  font: isAts ? 'Times New Roman' : 'Calibri'
                })
              ] : [])
            ]
          })
        );
        if (proj.description && proj.description.trim()) {
          paragraphs.push(
            new Paragraph({
              spacing: { before: 20, after: 30 },
              children: [
                new TextRun({
                  text: proj.description.trim(),
                  size: 19,
                  color: '374151',
                  font: isAts ? 'Times New Roman' : 'Calibri'
                })
              ]
            })
          );
        }
        if (proj.bullets && proj.bullets.length > 0) {
          for (const bullet of proj.bullets) {
            if (!bullet || !bullet.trim()) continue;
            paragraphs.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 20, after: 30 },
                children: [
                  new TextRun({
                    text: bullet.trim(),
                    size: 19,
                    color: '374151',
                    font: isAts ? 'Times New Roman' : 'Calibri'
                  })
                ]
              })
            );
          }
        }
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(0.6),
              bottom: convertInchesToTwip(0.6),
              left: convertInchesToTwip(0.6),
              right: convertInchesToTwip(0.6)
            }
          }
        },
        children: paragraphs
      }
    ]
  });

  return await Packer.toBuffer(doc);
}
