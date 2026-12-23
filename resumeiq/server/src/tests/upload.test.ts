import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { Document, Paragraph, Packer, TextRun } from 'docx';
import app from '../app.js';
import User from '../models/User.js';

describe('Resume Upload Security & Processing', () => {
  const testEmail = `upload_test_${Date.now()}@example.com`;
  let authCookie: string[];
  let csrfToken: string;
  let validDocxBuffer: Buffer;

  function extractCsrf(cookies: string[]): string {
    const csrfCookie = cookies.find(c => c.startsWith('resumeiq_csrf='));
    return csrfCookie ? csrfCookie.split(';')[0].split('=')[1] : '';
  }

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resumeiq');
    }

    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Upload Tester', email: testEmail, password: 'SecurePassword123!' });

    const cookies = reg.headers['set-cookie'] || [];
    authCookie = Array.isArray(cookies) ? cookies : [cookies];
    csrfToken = extractCsrf(authCookie);

    // Generate genuine DOCX buffer with PK\x03\x04 magic bytes
    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'Senior Full Stack Developer with React, TypeScript, Node.js, and cloud architecture expertise. Led agile teams to deliver high-scale distributed systems.',
                size: 24
              })
            ]
          })
        ]
      }]
    });
    validDocxBuffer = await Packer.toBuffer(doc);
  });

  afterAll(async () => {
    await User.deleteMany({ email: testEmail });
  });

  it('rejects unauthenticated upload requests with 401', async () => {
    const res = await request(app)
      .post('/api/analyze/upload')
      .attach('resume', validDocxBuffer, 'resume.docx');

    expect(res.status).toBe(401);
  });

  it('rejects upload without CSRF token with 403', async () => {
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .attach('resume', validDocxBuffer, 'resume.docx');

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('CSRF');
  });

  it('rejects upload request without file with 400', async () => {
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken);

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Choose a PDF');
  });

  it('rejects unsupported file type (e.g. .exe or .txt)', async () => {
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .attach('resume', Buffer.from('fake executable or text content'), 'script.exe');

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Only PDF, DOCX, and image');
  });

  it('rejects spoofed file with .pdf extension but invalid magic bytes', async () => {
    const fakePdf = Buffer.from('This is a plain text file pretending to be a PDF.');
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .attach('resume', fakePdf, { filename: 'malicious.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('File signature verification failed');
  });

  it('rejects spoofed file with .docx extension but invalid magic bytes', async () => {
    const fakeDocx = Buffer.from('Fake docx content without PK magic bytes header.');
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .attach('resume', fakeDocx, {
        filename: 'spoofed.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('File signature verification failed');
  });

  it('successfully uploads and extracts a valid DOCX with genuine magic bytes', async () => {
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .attach('resume', validDocxBuffer, {
        filename: 'valid_resume.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });

    expect(res.status).toBe(200);
    expect(res.body.filename).toBe('valid_resume.docx');
    expect(res.body.text).toContain('Senior Full Stack Developer');
    expect(res.body.analysis).toBeDefined();
    expect(res.body.analysis.score).toBeGreaterThan(0);
    expect(res.body.analysis.categories).toBeDefined();
    expect(res.body.analysis.categories.length).toBeGreaterThan(0);
  });

  it('successfully processes scanned/image-based PDF via OCR', async () => {
    const fs = await import('fs');
    const scannedPath = 'C:\\Users\\janan\\Downloads\\Janani shree resume.pdf';
    if (!fs.existsSync(scannedPath)) {
      return;
    }

    const scannedBuffer = fs.readFileSync(scannedPath);
    const res = await request(app)
      .post('/api/analyze/upload')
      .set('Cookie', authCookie)
      .set('X-CSRF-Token', csrfToken)
      .attach('resume', scannedBuffer, {
        filename: 'Janani_shree_resume.pdf',
        contentType: 'application/pdf'
      });

    expect(res.status).toBe(200);
    expect(res.body.ocrUsed).toBe(true);
    expect(res.body.text.length).toBeGreaterThan(50);
    expect(res.body.analysis).toBeDefined();
    expect(res.body.analysis.score).toBeGreaterThan(0);
  }, 30000);
});
