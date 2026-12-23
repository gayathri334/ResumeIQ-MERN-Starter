# ResumeIQ — MERN AI Resume Builder & Analyzer

A production-grade MERN stack application built with React, Vite, TypeScript, Express, MongoDB/Mongoose, JWT cookies, double-submit CSRF protection, and OpenAI-compatible AI suggestions and resume rewriting.

---

## 🌟 Key Features

### 1. Complete Email & Password Authentication
- **Dedicated Account Credentials**: Users register with their email address and create a password specifically for ResumeIQ (minimum 10 characters).
- **Zero Third-Party Dependency**: Google OAuth is completely optional; full access is provided directly via email and password.
- **Security & Privacy Safeguards**:
  - Passwords hashed using bcrypt (12 salt rounds); plain-text passwords are never stored.
  - Explanatory security notice ensures users never input their personal Gmail/email inbox passwords.
  - Interactive password visibility toggle and real-time password length validation.
- **Server-Side Session Security**:
  - `resumeiq_token`: Secure `HttpOnly` JWT cookie for session authentication.
  - `resumeiq_csrf`: Double-submit CSRF cookie matched against the `X-CSRF-Token` header for all state-mutating requests (`POST`, `PUT`, `DELETE`).
- **Brute-Force Rate Limiting**:
  - Authentication routes: 25 attempts / 15 minutes.
  - General API: 300 requests / 15 minutes.
  - AI & File Upload routes: 40 requests / 15 minutes.

### 2. Privacy & Data-Deletion Controls (GDPR / CCPA)
- **Strict User Isolation**: Resumes and uploads are scoped to the authenticated user ID and inaccessible to other users.
- **Data Portability (GDPR Article 20)**: Download a complete machine-readable JSON archive of all account data and saved resumes (`GET /api/auth/export-data`).
- **Right to Be Forgotten (GDPR Article 17)**: Cascade deletion permanently erases the user account, credentials, and all associated resume documents (`DELETE /api/auth/account`).
- **In-Memory File Processing**: Uploaded documents are parsed in memory buffers and never written to permanent disk storage.

### 3. Professional Resume Management & Export
- **Comprehensive CRUD Builder**: Full editing for profile, summary, experience, bullets, education, skills, and projects.
- **5 Professional Templates**:
  - **ATS Classic**: Single-column clean serif layout optimized for automated applicant tracking systems.
  - **Modern Teal**: Contemporary design with teal header accent and refined sans-serif typography.
  - **Minimal Charcoal**: Minimalist monochrome layout with clean lines.
  - **Executive Navy**: Premium two-column layout with sidebar and navy accents.
  - **Tech Violet**: Modern engineering layout with violet tags and monospace skill badges.
- **Reliable Multi-Format Export**:
  - Genuine DOCX export matching all 5 templates generated using the `docx` library.
  - Client-side vector PDF generation via `jspdf` and `html2canvas` with print stylesheet support.
- **Multimodal Document Ingestion & OCR**:
  - Direct text-stream extraction for text-based PDF and DOCX files.
  - Automatic OCR fallback for scanned or image-based PDFs using `pdf-to-img` and `tesseract.js`.
  - Native support for image resume formats (PNG, JPG, JPEG, WEBP) with magic-byte security verification.

### 4. Transparent ATS Scoring & AI Optimization
- **Deterministic 6-Category Rubric**:
  - Formatting & Structure
  - Resume Length & Density
  - Action Verbs (29 verified power verbs)
  - Measurable Metrics (numbers, percentages, dollar values)
  - Contact Information Completeness
  - Section Completeness
- **Job Description Keyword Matching**: Computes match percentage and displays matched vs. missing keywords.
- **User-Approved AI Bullet Rewriting**: Enhances bullet points using the STAR methodology with quantifiable impact prompts (`[X%]`), requiring user approval before applying changes.
- **Anti-Hallucination Guardrails**: AI suggestions strictly use existing qualifications without fabricating unverified metrics or experience.

---

## 🛠️ Requirements & Setup

### Prerequisites
- Node.js 20+
- MongoDB 6.0+ (Local instance or MongoDB Atlas)
- OpenAI-compatible API Key (for AI suggestions & rewriting)

### Environment Configuration

#### Server (`server/.env`)
```ini
PORT=4000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/resumeiq
JWT_SECRET=your-64-character-random-secret-key
JWT_EXPIRES_IN=1d
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
AI_API_KEY=your-api-key-here
MAX_UPLOAD_MB=5
```

#### Client (`client/.env`)
```ini
VITE_API_URL=http://localhost:4000/api
```

---

## 🚀 Running the Application

### 1. Start Server
```bash
cd server
npm install
npm run dev
```
The server will run on `http://localhost:4000`.

### 2. Start Client
```bash
cd client
npm install
npm run dev
```
The client will run on `http://localhost:5173`.

---

## 🧪 Testing & Verification

The test suite covers authentication, authorization, ownership, safe file uploads, scoring, AI integration, and document exports.

To execute the test suite:
```bash
cd server
npm test
```

### Actual Test Results (Verified)
```text
 ✓ src/tests/scoring.test.ts (2 tests)
 ✓ src/tests/ai.test.ts (6 tests)
 ✓ src/tests/docxExport.test.ts (2 tests)
 ✓ src/tests/upload.test.ts (7 tests)
 ✓ src/tests/ownership.test.ts (8 tests)
 ✓ src/tests/auth.test.ts (9 tests)

 Test Files  6 passed (6)
      Tests  34 passed (34)
```

### Test Coverage Details
1. **Authentication & Privacy (`auth.test.ts`)**:
   - Rejection of invalid email format and short passwords (< 10 characters).
   - Registration with password hashing, issuance of HttpOnly JWT and CSRF cookies.
   - Successful authentication and rejection of incorrect passwords (401 Unauthorized).
   - GDPR data export endpoint verification.
   - Cascading account and resume permanent deletion.
2. **Authorization & Ownership (`ownership.test.ts`)**:
   - Cross-user data isolation (User B cannot read, update, or delete User A's resumes).
   - CSRF token validation on all mutating routes (POST, PUT, DELETE).
   - Safe 404 responses on non-existent or invalid ObjectIds.
3. **Safe File Uploads (`upload.test.ts`)**:
   - Rejection of unauthenticated requests and requests without CSRF tokens.
   - Binary signature (magic bytes) verification for genuine PDF (`%PDF`) and DOCX (`PK\x03\x04`) files.
   - Rejection of spoofed files with invalid file signatures.
   - In-memory parsing and scoring of valid documents.
4. **Scoring & Analysis (`scoring.test.ts`)**:
   - Deterministic rubric scoring across all 6 categories.
   - Action verbs and metrics extraction.
   - Job description keyword overlap percentage computation.
5. **AI Integration & Error Handling (`ai.test.ts`)**:
   - Zod schema validation of AI responses.
   - Explicit handling for missing API keys (503), quota limits (429), API failures (502), and malformed JSON.
6. **Document Export (`docxExport.test.ts`)**:
   - Generates valid DOCX buffers across all 5 resume templates (`ats`, `modern`, `minimal`, `executive`, `tech`).

---

## 📡 API Overview

| Method | Endpoint | Description | Auth Required | CSRF Required |
| :--- | :--- | :--- | :---: | :---: |
| `GET` | `/api/health` | Service health status | No | No |
| `GET` | `/api/auth/csrf-token` | Fetch CSRF token | No | No |
| `POST` | `/api/auth/register` | Register new user account | No | No |
| `POST` | `/api/auth/login` | Sign in with email and password | No | No |
| `POST` | `/api/auth/logout` | Sign out and clear cookies | No | No |
| `GET` | `/api/auth/me` | Current authenticated user profile | Yes | No |
| `GET` | `/api/auth/export-data`| Export all account & resume data (JSON) | Yes | No |
| `DELETE`| `/api/auth/account` | Delete account and all resumes | Yes | Yes |
| `GET` | `/api/resumes` | List user resumes | Yes | No |
| `POST` | `/api/resumes` | Create new resume | Yes | Yes |
| `GET` | `/api/resumes/:id` | Get specific resume | Yes | No |
| `PUT` | `/api/resumes/:id` | Update resume | Yes | Yes |
| `DELETE`| `/api/resumes/:id` | Delete resume | Yes | Yes |
| `GET` | `/api/resumes/:id/export/docx`| Download resume as DOCX | Yes | No |
| `POST` | `/api/analyze/upload` | Upload & analyze PDF/DOCX file | Yes | Yes |
| `POST` | `/api/analyze/text` | Score resume text against job description | Yes | Yes |
| `POST` | `/api/analyze/ai-suggestions` | AI suggestions with anti-hallucination check | Yes | Yes |
| `POST` | `/api/analyze/ai-rewrite` | AI STAR bullet point rewriting | Yes | Yes |
