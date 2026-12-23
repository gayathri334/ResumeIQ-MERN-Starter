import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.js';
import Resume from '../models/Resume.js';

describe('Resume Ownership, Privacy, and CSRF Protection', () => {
  let userACookie: string[];
  let userBCookie: string[];
  let csrfTokenA: string;
  let csrfTokenB: string;
  let resumeAId: string;
  const testEmailA = `owner_a_${Date.now()}@example.com`;
  const testEmailB = `owner_b_${Date.now()}@example.com`;

  function extractCsrf(cookies: string[]): string {
    const csrfCookie = cookies.find(c => c.startsWith('resumeiq_csrf='));
    return csrfCookie ? csrfCookie.split(';')[0].split('=')[1] : '';
  }

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resumeiq');
    }

    // Register User A
    const resA = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User A', email: testEmailA, password: 'Password12345' });
    expect(resA.status).toBe(201);
    const cookiesA = resA.headers['set-cookie'] || [];
    userACookie = Array.isArray(cookiesA) ? cookiesA : [cookiesA];
    csrfTokenA = extractCsrf(userACookie);

    // Register User B
    const resB = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User B', email: testEmailB, password: 'Password12345' });
    expect(resB.status).toBe(201);
    const cookiesB = resB.headers['set-cookie'] || [];
    userBCookie = Array.isArray(cookiesB) ? cookiesB : [cookiesB];
    csrfTokenB = extractCsrf(userBCookie);
  });

  afterAll(async () => {
    await User.deleteMany({ email: { $in: [testEmailA, testEmailB] } });
    if (resumeAId) {
      await Resume.findByIdAndDelete(resumeAId);
    }
  });

  it('rejects resume creation when CSRF token is missing (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/resumes')
      .set('Cookie', userACookie)
      // No X-CSRF-Token header
      .send({
        title: 'Unprotected Resume',
        template: 'ats'
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('CSRF token missing');
  });

  it('allows User A to create and retrieve their own resume with valid CSRF token', async () => {
    const res = await request(app)
      .post('/api/resumes')
      .set('Cookie', userACookie)
      .set('X-CSRF-Token', csrfTokenA)
      .send({
        title: "User A's Executive Resume",
        template: 'executive',
        profile: {
          fullName: 'Alice Anderson',
          headline: 'VP of Engineering',
          email: testEmailA
        },
        summary: 'Strategic technology executive with track record of scaling high-growth engineering teams.',
        skills: ['Leadership', 'System Architecture', 'Cloud Strategy'],
        experience: [
          {
            company: 'Tech Giant Corp',
            role: 'VP Engineering',
            dates: '2020 – Present',
            location: 'New York, NY',
            bullets: ['Scaled engineering team from 20 to 180 engineers across 4 timezones.']
          }
        ],
        education: [
          {
            school: 'Columbia University',
            degree: 'M.S. in Computer Science',
            dates: '2015 – 2017'
          }
        ],
        projects: [
          {
            name: 'Enterprise Cloud Transformation',
            role: 'Executive Sponsor',
            description: 'Migrated 50+ legacy applications to modern cloud infrastructure.'
          }
        ]
      });

    expect(res.status).toBe(201);
    expect(res.body.resume).toBeDefined();
    expect(res.body.resume.template).toBe('executive');
    resumeAId = res.body.resume._id;

    // Verify User A can fetch it
    const fetchRes = await request(app)
      .get(`/api/resumes/${resumeAId}`)
      .set('Cookie', userACookie);

    expect(fetchRes.status).toBe(200);
    expect(fetchRes.body.resume.title).toBe("User A's Executive Resume");
  });

  it('prevents User B from accessing User A’s resume (GET)', async () => {
    const res = await request(app)
      .get(`/api/resumes/${resumeAId}`)
      .set('Cookie', userBCookie);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Resume not found.');
  });

  it('prevents User B from updating User A’s resume (PUT)', async () => {
    const res = await request(app)
      .put(`/api/resumes/${resumeAId}`)
      .set('Cookie', userBCookie)
      .set('X-CSRF-Token', csrfTokenB)
      .send({
        title: 'Tampered Title by User B'
      });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Resume not found.');

    // Confirm title was unchanged
    const check = await Resume.findById(resumeAId);
    expect(check?.title).toBe("User A's Executive Resume");
  });

  it('prevents User B from deleting User A’s resume (DELETE)', async () => {
    const res = await request(app)
      .delete(`/api/resumes/${resumeAId}`)
      .set('Cookie', userBCookie)
      .set('X-CSRF-Token', csrfTokenB);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Resume not found.');

    // Confirm resume still exists
    const check = await Resume.findById(resumeAId);
    expect(check).not.toBeNull();
  });

  it('prevents User B from exporting User A’s resume (GET /export/docx)', async () => {
    const res = await request(app)
      .get(`/api/resumes/${resumeAId}/export/docx`)
      .set('Cookie', userBCookie);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Resume not found.');
  });

  it('allows User A to export their resume as a DOCX attachment', async () => {
    const res = await request(app)
      .get(`/api/resumes/${resumeAId}/export/docx`)
      .set('Cookie', userACookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('wordprocessingml.document');
    expect(res.headers['content-disposition']).toContain('attachment');
  });

  it('handles invalid ObjectIds gracefully with 404 instead of 500', async () => {
    const res = await request(app)
      .get('/api/resumes/invalid-nonexistent-id')
      .set('Cookie', userACookie);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Resume not found.');
  });
});
