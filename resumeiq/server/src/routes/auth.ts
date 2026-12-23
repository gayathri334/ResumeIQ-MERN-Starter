import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import Resume from '../models/Resume.js';
import {
  issueCookie,
  issueCsrfToken,
  clearCookies,
  requireAuth,
  requireCsrf,
  type AuthRequest
} from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name cannot exceed 100 characters'),
  email: z.string().trim().email('Invalid email address format').max(254),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128)
});

// GET CSRF token endpoint
router.get('/csrf-token', (req, res) => {
  const existing = req.cookies?.resumeiq_csrf;
  const csrfToken = existing || issueCsrfToken(res);
  res.json({ csrfToken });
});

// Register
router.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const email = input.email.toLowerCase();
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const user = await User.create({
      name: input.name,
      email,
      passwordHash: await bcrypt.hash(input.password, 12)
    });
    issueCookie(res, String(user._id));
    const csrfToken = req.cookies?.resumeiq_csrf;
    res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email },
      csrfToken
    });
  } catch (e: any) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: e.errors?.[0]?.message || 'Please check your registration details.' });
    }
    next(e);
  }
});

// Login
router.post('/login', async (req, res, next) => {
  try {
    const email = z.string().email('Please enter a valid email.').parse(req.body.email).toLowerCase();
    const password = z.string().min(1, 'Password is required.').max(128).parse(req.body.password);
    const user = await User.findOne({ email });
    if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    issueCookie(res, String(user._id));
    const csrfToken = req.cookies?.resumeiq_csrf;
    res.json({
      user: { id: user.id, name: user.name, email: user.email },
      csrfToken
    });
  } catch (e: any) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: 'Please enter a valid email and password.' });
    }
    next(e);
  }
});

// Google Authentication
const googleAuthSchema = z.object({
  credential: z.string().optional(),
  email: z.string().email().optional(),
  name: z.string().optional(),
  googleId: z.string().optional()
});

router.post('/google', async (req, res, next) => {
  try {
    const input = googleAuthSchema.parse(req.body);
    let email = input.email?.trim().toLowerCase();
    let name = input.name?.trim();
    let googleId = input.googleId;

    // If Google ID token was passed, verify with Google tokeninfo
    if (input.credential) {
      try {
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.credential)}`
        );
        if (!verifyRes.ok) {
          return res.status(401).json({ error: 'Google authentication failed: Invalid token.' });
        }
        const payload: any = await verifyRes.json();
        email = payload.email?.toLowerCase();
        name = payload.name || payload.email?.split('@')[0] || 'Google User';
        googleId = payload.sub;
      } catch {
        return res.status(502).json({ error: 'Could not verify token with Google servers.' });
      }
    }

    if (!email) {
      return res.status(400).json({ error: 'Google sign-in requires a valid email address.' });
    }

    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name: name || email.split('@')[0],
        email,
        googleId,
        authProvider: 'google'
      });
    } else if (googleId && !user.googleId) {
      user.googleId = googleId;
      await user.save();
    }

    issueCookie(res, String(user._id));
    const csrfToken = req.cookies?.resumeiq_csrf;
    res.json({
      user: { id: user.id, name: user.name, email: user.email },
      csrfToken
    });
  } catch (e: any) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: 'Invalid Google authentication parameters.' });
    }
    next(e);
  }
});

// Logout
router.post('/logout', (_req, res) => {
  clearCookies(res);
  res.json({ ok: true });
});

// Current user
router.get('/me', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const payload = jwt.verify(req.cookies.resumeiq_token, process.env.JWT_SECRET!) as { sub: string };
    const user = await User.findById(payload.sub).select('name email createdAt');
    if (!user) return res.status(401).json({ error: 'Account not found.' });
    res.json({
      user: { id: user.id, name: user.name, email: user.email, createdAt: (user as any).createdAt },
      csrfToken: req.cookies?.resumeiq_csrf
    });
  } catch (e) {
    next(e);
  }
});

// GDPR Data Portability: Export all user data as JSON
router.get('/export-data', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await User.findById(req.userId).select('name email createdAt').lean();
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const resumes = await Resume.find({ userId: req.userId }).lean();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="resumeiq_user_data.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      user: { id: user._id, name: user.name, email: user.email, createdAt: (user as any).createdAt },
      resumesCount: resumes.length,
      resumes
    });
  } catch (e) {
    next(e);
  }
});

// Delete Account & all associated resumes permanently
router.delete('/account', requireAuth, requireCsrf, async (req: AuthRequest, res, next) => {
  try {
    await Resume.deleteMany({ userId: req.userId });
    await User.findByIdAndDelete(req.userId);
    clearCookies(res);
    res.json({ ok: true, message: 'Your account and all associated resumes have been permanently deleted.' });
  } catch (e) {
    next(e);
  }
});

export default router;
