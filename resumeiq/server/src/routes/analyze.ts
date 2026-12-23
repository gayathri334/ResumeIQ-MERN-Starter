import { Router } from 'express';
import path from 'path';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { z } from 'zod';
import { requireAuth, requireCsrf } from '../middleware/auth.js';
import { scoreResume } from '../services/scoring.js';
import { getAiSuggestions, rewriteBullet } from '../services/ai.js';
import { ocrImageBuffer, ocrPdfBuffer } from '../services/ocr.js';

const router = Router();
router.use(requireAuth);
router.use(requireCsrf);

const maxMb = Number(process.env.MAX_UPLOAD_MB || 5);

const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.png', '.jpg', '.jpeg', '.webp'];
const SUPPORTED_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp'
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const hasValidExt = SUPPORTED_EXTENSIONS.includes(ext);
    const hasValidMime = SUPPORTED_MIMES.includes(file.mimetype) || file.mimetype.startsWith('image/');

    if (!hasValidExt || !hasValidMime) {
      cb(new Error('Only PDF, DOCX, and image (PNG, JPG) files are supported.'));
    } else {
      cb(null, true);
    }
  }
});

/**
 * Validates the true file signature (magic bytes) to prevent executable masquerading.
 */
function validateMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (!buffer || buffer.length < 4) return false;

  // PDF signature: %PDF (0x25, 0x50, 0x44, 0x46)
  if (mimetype === 'application/pdf') {
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  }

  // DOCX / ZIP signature: PK\x03\x04 (0x50, 0x4B, 0x03, 0x04)
  if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }

  // PNG signature: \x89PNG (0x89, 0x50, 0x4E, 0x47)
  if (mimetype === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }

  // JPEG signature: 0xFF, 0xD8, 0xFF
  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // WEBP signature: RIFF....WEBP
  if (mimetype === 'image/webp') {
    if (buffer.length < 12) return false;
    const isRiff = buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
    const isWebp = buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
    return isRiff && isWebp;
  }

  return false;
}

async function extract(file: Express.Multer.File): Promise<{ text: string; ocrUsed: boolean }> {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  // 1. Direct Image Files (PNG, JPG, WEBP)
  if (mime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    const text = await ocrImageBuffer(file.buffer);
    return { text, ocrUsed: true };
  }

  // 2. DOCX Word document
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return { text: result.value || '', ocrUsed: false };
  }

  // 3. PDF document
  if (mime === 'application/pdf' || ext === '.pdf') {
    let parsedText = '';
    try {
      const result = await pdfParse(file.buffer);
      parsedText = (result.text || '').trim();
    } catch {
      // Ignore pdf-parse error and proceed to OCR fallback
    }

    // If PDF contains sufficient selectable text, return immediately
    if (parsedText.length >= 30) {
      return { text: parsedText, ocrUsed: false };
    }

    // Scanned or image-based PDF: fallback to OCR
    try {
      const ocrText = await ocrPdfBuffer(file.buffer);
      if (ocrText.trim().length > 0) {
        return { text: ocrText, ocrUsed: true };
      }
    } catch (ocrErr) {
      console.error('PDF OCR extraction error:', ocrErr);
    }

    return { text: parsedText, ocrUsed: false };
  }

  return { text: '', ocrUsed: false };
}

router.post('/upload', upload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Choose a PDF, DOCX, or image resume.' });
    }

    // Magic bytes verification
    if (!validateMagicBytes(req.file.buffer, req.file.mimetype)) {
      return res.status(400).json({
        error: 'File signature verification failed: File content does not match genuine PDF, DOCX, or image format.'
      });
    }

    const { text, ocrUsed } = await extract(req.file);
    if (text.trim().length < 30) {
      return res.status(422).json({
        error: 'Could not extract enough text from the document. Please ensure the resume is clear and legible, or paste the text directly.'
      });
    }

    // Path traversal prevention & filename sanitization
    const baseName = path.basename(req.file.originalname);
    const cleanFilename = baseName.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 120);

    res.json({
      filename: cleanFilename,
      text,
      ocrUsed,
      analysis: scoreResume(text)
    });
  } catch (e) {
    next(e);
  }
});

router.post('/text', (req, res) => {
  const parsed = z.object({
    text: z.string().min(30, 'Resume text must be at least 30 characters.').max(20000, 'Resume text cannot exceed 20,000 characters.'),
    jobDescription: z.string().max(12000, 'Job description cannot exceed 12,000 characters.').optional()
  }).safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid text input.' });
  }
  res.json({ analysis: scoreResume(parsed.data.text, parsed.data.jobDescription || '') });
});

router.post('/ai-suggestions', async (req, res, next) => {
  try {
    const parsed = z.object({
      text: z.string().min(30).max(20000),
      jobDescription: z.string().max(12000).optional()
    }).parse(req.body);

    const suggestions = await getAiSuggestions(parsed.text, parsed.jobDescription || '');
    res.json({ suggestions });
  } catch (e: any) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: 'Please provide valid resume text.' });
    }
    if (e?.status) {
      return res.status(e.status).json({ error: e.message });
    }
    next(e);
  }
});

router.post('/ai-rewrite', async (req, res, next) => {
  try {
    const parsed = z.object({
      bullet: z.string().min(5).max(1000),
      jobDescription: z.string().max(8000).optional(),
      targetRole: z.string().max(120).optional()
    }).parse(req.body);

    const rewrite = await rewriteBullet(
      parsed.bullet,
      parsed.jobDescription || '',
      parsed.targetRole || ''
    );
    res.json({ rewrite });
  } catch (e: any) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: 'Please provide a valid bullet point to rewrite (5–1,000 characters).' });
    }
    if (e?.status) {
      return res.status(e.status).json({ error: e.message });
    }
    next(e);
  }
});

export default router;
