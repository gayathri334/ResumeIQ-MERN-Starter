import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Resume from '../models/Resume.js';
import { requireAuth, requireCsrf, type AuthRequest } from '../middleware/auth.js';
import { generateResumeDocx } from '../services/docxExport.js';

const router = Router();

const educationItem = z.union([
  z.string().max(1000),
  z.object({
    school: z.string().max(150).optional(),
    degree: z.string().max(150).optional(),
    dates: z.string().max(100).optional(),
    location: z.string().max(120).optional(),
    details: z.string().max(1000).optional()
  })
]);

const projectItem = z.union([
  z.string().max(1500),
  z.object({
    name: z.string().max(150).optional(),
    role: z.string().max(150).optional(),
    link: z.string().max(300).optional(),
    dates: z.string().max(100).optional(),
    description: z.string().max(1000).optional(),
    bullets: z.array(z.string().max(1000)).max(30).optional()
  })
]);

const resumeInput = z.object({
  title: z.string().trim().min(1).max(120),
  template: z.enum(['modern', 'minimal', 'ats', 'executive', 'tech']).optional(),
  profile: z.object({
    fullName: z.string().max(120).optional(),
    headline: z.string().max(160).optional(),
    email: z.string().max(254).optional(),
    phone: z.string().max(40).optional(),
    location: z.string().max(120).optional(),
    linkedin: z.string().max(300).optional(),
    github: z.string().max(300).optional(),
    website: z.string().max(300).optional()
  }).optional(),
  summary: z.string().max(3000).optional(),
  skills: z.array(z.string().max(100)).max(80).optional(),
  education: z.array(educationItem).max(30).optional(),
  experience: z.array(z.object({
    company: z.string().max(150).optional(),
    role: z.string().max(150).optional(),
    dates: z.string().max(100).optional(),
    location: z.string().max(120).optional(),
    bullets: z.array(z.string().max(1000)).max(30).optional()
  })).max(30).optional(),
  projects: z.array(projectItem).max(40).optional()
});

// EXPORT direct draft to DOCX (stateless generation from provided JSON payload)
router.post('/export/docx', async (req, res, next) => {
  try {
    const data = resumeInput.parse(req.body);
    const buffer = await generateResumeDocx(data);
    const safeTitle = (data.title || 'resume').replace(/[^a-zA-Z0-9_\-]/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.docx"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.send(buffer);
  } catch (e: any) {
    if (e?.name === 'ZodError') return res.status(400).json({ error: 'Invalid resume data for export.' });
    next(e);
  }
});

// All routes below interact with user database records and require full session auth + CSRF validation
router.use(requireAuth);
router.use(requireCsrf);

// GET all resumes for authenticated user
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const resumes = await Resume.find({ userId: req.userId }).sort({ updatedAt: -1 }).lean();
    res.json({ resumes });
  } catch (e) {
    next(e);
  }
});

// CREATE resume
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const data = resumeInput.parse(req.body);
    const resume = await Resume.create({ ...data, userId: req.userId });
    res.status(201).json({ resume });
  } catch (e: any) {
    if (e?.name === 'ZodError') return res.status(400).json({ error: 'Invalid resume data.', details: e.errors });
    next(e);
  }
});

// GET single resume (Strictly verifies ownership)
router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Resume not found.' });
    }
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found.' });
    res.json({ resume });
  } catch (e) {
    next(e);
  }
});

// UPDATE single resume (Strictly verifies ownership)
router.put('/:id', async (req: AuthRequest, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Resume not found.' });
    }
    const data = resumeInput.parse(req.body);
    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      data,
      { new: true, runValidators: true }
    );
    if (!resume) return res.status(404).json({ error: 'Resume not found.' });
    res.json({ resume });
  } catch (e: any) {
    if (e?.name === 'ZodError') return res.status(400).json({ error: 'Invalid resume data.', details: e.errors });
    next(e);
  }
});

// DELETE single resume (Strictly verifies ownership)
router.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Resume not found.' });
    }
    const deleted = await Resume.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) return res.status(404).json({ error: 'Resume not found.' });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// EXPORT saved resume to DOCX
router.get('/:id/export/docx', async (req: AuthRequest, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Resume not found.' });
    }
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.userId }).lean();
    if (!resume) return res.status(404).json({ error: 'Resume not found.' });

    const buffer = await generateResumeDocx(resume as any);
    const safeTitle = (resume.title || 'resume').replace(/[^a-zA-Z0-9_\-]/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.docx"`);
    res.send(buffer);
  } catch (e) {
    next(e);
  }
});

export default router;
