import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import authRoutes from './routes/auth.js';
import resumeRoutes from './routes/resumes.js';
import analyzeRoutes from './routes/analyze.js';

const app = express();

// Security headers with Helmet
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS configuration for client origin with credentials
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true
}));

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// 1. General API Rate Limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again later.' }
});
app.use('/api/', generalLimiter);

// 2. Strict Auth Rate Limiter (Brute force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login or registration attempts. Please try again in 15 minutes.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/google', authLimiter);

// 3. AI & Upload Rate Limiter (Resource exhaustion protection)
const uploadAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many upload or AI requests. Please wait a few moments before trying again.' }
});
app.use('/api/analyze/upload', uploadAiLimiter);
app.use('/api/analyze/ai-suggestions', uploadAiLimiter);
app.use('/api/analyze/ai-rewrite', uploadAiLimiter);

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'resumeiq-api', timestamp: new Date() }));

// Mount feature routers
app.use('/api/auth', authRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/analyze', analyzeRoutes);

// Centralized error handling
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // Handle Multer file upload errors gracefully
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `File too large. Maximum allowed size is ${process.env.MAX_UPLOAD_MB || 5}MB.` });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }

  // Handle custom file filter or validation errors
  if (err?.message?.includes('Only PDF') || err?.message?.includes('supported.')) {
    return res.status(400).json({ error: err.message });
  }

  const status = err?.status || 500;
  const message = status === 500 ? 'Internal server error' : err.message;
  if (status === 500) {
    console.error('Unhandled request error:', err);
  }
  res.status(status).json({ error: message });
});

export default app;
