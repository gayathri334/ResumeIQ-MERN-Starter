import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.js';
import Resume from '../models/Resume.js';

describe('Authentication, Security & Data Privacy Routes', () => {
  const testEmail = `auth_test_${Date.now()}@example.com`;
  let authCookie: string[];
  let csrfToken: string;

  function extractCsrf(cookies: string[]): string {
    const csrfCookie = cookies.find(c => c.startsWith('resumeiq_csrf='));
    return csrfCookie ? csrfCookie.split(';')[0].split('=')[1] : '';
  }

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resumeiq');
    }
  });

  afterAll(async () => {
    await User.deleteMany({ email: testEmail });
  });

  it('rejects registration with short password (< 10 chars)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Short Pwd', email: testEmail, password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('at least 10 characters');
  });

  it('rejects registration with invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bad Email', email: 'not-an-email', password: 'ValidPassword123' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid email');
  });

  it('registers a new user and issues auth & CSRF cookies', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Secure Tester', email: testEmail, password: 'SuperSecretPassword123!' });

    expect(res.status).toBe(201);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(testEmail);

    const cookies = res.headers['set-cookie'] || [];
    authCookie = Array.isArray(cookies) ? cookies : [cookies];
    csrfToken = extractCsrf(authCookie);
    expect(csrfToken).toBeTruthy();
  });

  it('rejects duplicate email registration with 409 Conflict', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Duplicate User', email: testEmail, password: 'AnotherPassword123' });

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('already exists');
  });

  it('authenticates user on login and verifies credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'SuperSecretPassword123!' });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(testEmail);
  });

  it('rejects login with incorrect password with 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'WrongPassword999' });

    expect(res.status).toBe(401);
    expect(res.body.error).toContain('Invalid email or password');
  });

  it('returns current authenticated user on /api/auth/me', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(testEmail);
  });

  it('exports user data package for GDPR portability on /api/auth/export-data', async () => {
    // Create a sample resume for this user
    await request(app)
      .post('/api/resumes')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Exportable Resume',
        template: 'modern'
      });

    const res = await request(app)
      .get('/api/auth/export-data')
      .set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(testEmail);
    expect(res.body.resumes.length).toBeGreaterThanOrEqual(1);
  });

  it('permanently deletes user account and all resumes on DELETE /api/auth/account', async () => {
    const res = await request(app)
      .delete('/api/auth/account')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    // Verify user no longer exists
    const checkUser = await User.findOne({ email: testEmail });
    expect(checkUser).toBeNull();
  });

  it('rejects Google authentication without email or credential with 400', async () => {
    const res = await request(app)
      .post('/api/auth/google')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('requires a valid email');
  });

  it('authenticates user via Google and issues auth and CSRF cookies', async () => {
    const googleEmail = `google_user_${Date.now()}@example.com`;
    const res = await request(app)
      .post('/api/auth/google')
      .send({
        email: googleEmail,
        name: 'Google Auth Tester',
        googleId: 'google-sub-123456789'
      });

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(googleEmail);
    expect(res.body.user.name).toBe('Google Auth Tester');

    const cookies = res.headers['set-cookie'] || [];
    const cookieArray = Array.isArray(cookies) ? cookies : [cookies];
    expect(cookieArray.some(c => c.startsWith('resumeiq_token='))).toBe(true);
    expect(cookieArray.some(c => c.startsWith('resumeiq_csrf='))).toBe(true);

    // Clean up
    await User.deleteMany({ email: googleEmail });
  });
});
