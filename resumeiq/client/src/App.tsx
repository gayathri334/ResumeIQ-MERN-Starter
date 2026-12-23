import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Sparkles,
  LayoutDashboard,
  SearchCheck,
  Plus,
  Download,
  Trash2,
  Upload,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  WandSparkles,
  ChevronUp,
  ChevronDown,
  Printer,
  FileDown,
  Cloud,
  ExternalLink,
  Briefcase,
  GraduationCap,
  Code2,
  User as UserIcon,
  Globe,
  ShieldCheck,
  FileJson,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { api, json } from './api';

type User = { id: string; name: string; email: string };

export type ExperienceItem = {
  company: string;
  role: string;
  dates: string;
  location?: string;
  bullets: string[];
};

export type EducationItem = {
  school: string;
  degree: string;
  dates: string;
  location?: string;
  details?: string;
};

export type ProjectItem = {
  name: string;
  role?: string;
  link?: string;
  dates?: string;
  description?: string;
  bullets?: string[];
};

export type ResumeProfile = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  website?: string;
};

export type ResumeTemplate = 'ats' | 'modern' | 'minimal' | 'executive' | 'tech';

export type Resume = {
  _id: string;
  title: string;
  template: ResumeTemplate;
  profile: ResumeProfile;
  summary: string;
  skills: string[];
  education: Array<string | EducationItem>;
  experience: ExperienceItem[];
  projects: Array<string | ProjectItem>;
  createdAt?: string;
  updatedAt?: string;
};

const SUGGESTED_SKILLS = [
  'React', 'TypeScript', 'Node.js', 'Express', 'MongoDB', 'PostgreSQL',
  'JavaScript', 'Python', 'Docker', 'AWS', 'REST APIs', 'GraphQL',
  'Tailwind CSS', 'Git', 'CI/CD', 'Agile', 'System Design'
];

function normalizeEducation(item: string | EducationItem): EducationItem {
  if (typeof item === 'string') {
    const parts = item.split(/[·—–-]/).map(s => s.trim()).filter(Boolean);
    return {
      degree: parts[0] || item,
      school: parts[1] || '',
      dates: parts[2] || '',
      location: '',
      details: parts.slice(3).join(' · ')
    };
  }
  return {
    school: item.school || '',
    degree: item.degree || '',
    dates: item.dates || '',
    location: item.location || '',
    details: item.details || ''
  };
}

function normalizeProject(item: string | ProjectItem): ProjectItem {
  if (typeof item === 'string') {
    const parts = item.split(/[—–-]/).map(s => s.trim()).filter(Boolean);
    return {
      name: parts[0] || item,
      description: parts.slice(1).join(' — '),
      role: '',
      link: '',
      dates: '',
      bullets: []
    };
  }
  return {
    name: item.name || '',
    role: item.role || '',
    link: item.link || '',
    dates: item.dates || '',
    description: item.description || '',
    bullets: item.bullets || []
  };
}

const blankResume = (): Partial<Resume> => ({
  title: 'My Professional Resume',
  template: 'ats',
  profile: {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    website: ''
  },
  summary: '',
  skills: ['React', 'TypeScript', 'Node.js'],
  education: [
    {
      school: 'University Name',
      degree: 'B.S. in Computer Science',
      dates: '2019 – 2023',
      location: 'City, State',
      details: 'Dean’s Honor List'
    }
  ],
  experience: [
    {
      company: 'Innovate Tech Labs',
      role: 'Full Stack Software Engineer',
      dates: '2023 – Present',
      location: 'San Francisco, CA',
      bullets: [
        'Built full-stack React and Express web applications serving 50,000+ monthly active users.',
        'Optimized MongoDB queries and caching strategies, reducing latency by 35%.'
      ]
    }
  ],
  projects: [
    {
      name: 'ResumeIQ Cloud',
      role: 'Creator & Lead Developer',
      link: 'https://github.com/example/resumeiq',
      dates: '2024',
      description: 'AI-assisted resume optimizer with automated ATS rubric checking.',
      bullets: ['Implemented end-to-end PDF/DOCX parsing and real-time template switching.']
    }
  ]
});

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [auth, setAuth] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [current, setCurrent] = useState<Partial<Resume> | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [view, setView] = useState<'dashboard' | 'builder' | 'analyzer'>('dashboard');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [suggestions, setSuggestions] = useState<any>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [aiError, setAiError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [copiedRewriteIdx, setCopiedRewriteIdx] = useState<number | null>(null);
  const [activeRewrite, setActiveRewrite] = useState<{
    expIdx: number;
    bulletIdx: number;
    rewrite: any;
  } | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [lastExportedFile, setLastExportedFile] = useState<string>('');
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  async function triggerAiBulletRewrite(expIdx: number, bulletIdx: number, bullet: string, role?: string) {
    if (!bullet.trim()) return;
    setBusy(true);
    try {
      const data = await api<{ rewrite: any }>('/analyze/ai-rewrite', json('POST', {
        bullet,
        targetRole: role || '',
        jobDescription
      }));
      setActiveRewrite({ expIdx, bulletIdx, rewrite: data.rewrite });
      message('AI suggested rewrite generated. Review and approve to apply.');
    } catch (err: any) {
      message(err.message || 'AI rewrite unavailable.');
    } finally {
      setBusy(false);
    }
  }

  const loadResumes = async () => {
    try {
      const data = await api<{ resumes: Resume[] }>('/resumes');
      setResumes(data.resumes || []);
    } catch (err: any) {
      console.error('Failed to load resumes:', err);
    }
  };

  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then(r => {
        setUser(r.user);
        return loadResumes();
      })
      .catch(() => {});
  }, []);

  const message = (s: string) => {
    setNotice(s);
    window.setTimeout(() => setNotice(''), 5000);
  };

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const emailTrimmed = auth.email.trim();
    if (!emailTrimmed || !emailTrimmed.includes('@')) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (authMode === 'register') {
      if (!auth.name.trim()) {
        setAuthError('Please enter your full name.');
        return;
      }
      if (auth.password.length < 10) {
        setAuthError('ResumeIQ password must be at least 10 characters long.');
        return;
      }
    } else {
      if (!auth.password) {
        setAuthError('Please enter your ResumeIQ password.');
        return;
      }
    }

    setBusy(true);
    try {
      const data = await api<{ user: User }>(
        `/auth/${authMode === 'register' ? 'register' : 'login'}`,
        json('POST', {
          ...auth,
          email: emailTrimmed
        })
      );
      setUser(data.user);
      setAuth({ name: '', email: '', password: '' });
      setAuthError(null);
      await loadResumes();
      message(`Welcome to ResumeIQ, ${data.user.name}.`);
    } catch (e: any) {
      const errMsg = e.message || 'Authentication failed. Please check your credentials.';
      setAuthError(errMsg);
      message(errMsg);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api('/auth/logout', json('POST'));
    setUser(null);
    setResumes([]);
    setCurrent(null);
    setCurrentId(null);
  }

  function newResume() {
    setCurrent(blankResume());
    setCurrentId(null);
    setView('builder');
  }

  async function openResume(id: string) {
    try {
      setBusy(true);
      const data = await api<{ resume: Resume }>(`/resumes/${id}`);
      setCurrent(data.resume);
      setCurrentId(id);
      setView('builder');
    } catch (e: any) {
      message(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveResume() {
    if (!current) return;
    setBusy(true);
    try {
      const data = await api<{ resume: Resume }>(
        currentId ? `/resumes/${currentId}` : '/resumes',
        json(currentId ? 'PUT' : 'POST', current)
      );
      setCurrent(data.resume);
      setCurrentId(data.resume._id);
      await loadResumes();
      message('Resume saved successfully.');
    } catch (e: any) {
      message(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteResume(id: string) {
    if (!window.confirm('Delete this resume permanently?')) return;
    try {
      await api(`/resumes/${id}`, json('DELETE'));
      await loadResumes();
      if (currentId === id) {
        setCurrent(null);
        setCurrentId(null);
        setView('dashboard');
      }
      message('Resume deleted.');
    } catch (e: any) {
      message(e.message);
    }
  }

  // Universal bulletproof download helper ensuring actual filenames with extensions
  function downloadBlob(blob: Blob, filename: string) {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = dataUrl;
      a.setAttribute('download', filename);
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 1000);
    };
    reader.onerror = () => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.setAttribute('download', filename);
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 10000);
    };
    reader.readAsDataURL(blob);
  }

  async function exportAccountData() {
    try {
      setBusy(true);
      let payload: any;
      if (user) {
        payload = await api<any>('/auth/export-data');
      } else {
        payload = {
          exportedAt: new Date().toISOString(),
          accountType: 'guest',
          resumesCount: 1,
          resumes: [current || blankResume()]
        };
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const filename = `resumeiq_data_export_${new Date().toISOString().slice(0, 10)}.json`;
      downloadBlob(blob, filename);
      message('Account and resume data archive downloaded successfully.');
    } catch (err: any) {
      console.error('Export error:', err);
      message(err.message || 'Failed to export account data.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    try {
      setBusy(true);
      if (user) {
        await api('/auth/account', json('DELETE'));
        setUser(null);
      }
      setResumes([]);
      setCurrent(blankResume());
      setCurrentId(null);
      setDeleteConfirmStep(false);
      setDeleteConfirmText('');
      setPrivacyOpen(false);
      message('Your account and all associated resumes have been permanently removed.');
    } catch (err: any) {
      message(err.message || 'Failed to delete account.');
    } finally {
      setBusy(false);
    }
  }

  function patch<K extends keyof Resume>(key: K, value: Resume[K]) {
    setCurrent(prev => (prev ? { ...prev, [key]: value } : prev));
  }

  function patchProfile(key: keyof ResumeProfile, value: string) {
    setCurrent(prev =>
      prev ? { ...prev, profile: { ...(prev.profile || ({} as ResumeProfile)), [key]: value } } : prev
    );
  }

  // Experience Handlers
  function addExperience() {
    const newExp: ExperienceItem = {
      company: '',
      role: '',
      dates: '',
      location: '',
      bullets: ['']
    };
    setCurrent(prev =>
      prev ? { ...prev, experience: [...(prev.experience || []), newExp] } : prev
    );
  }

  function updateExperience(idx: number, patchField: Partial<ExperienceItem>) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.experience || [])];
      list[idx] = { ...list[idx], ...patchField };
      return { ...prev, experience: list };
    });
  }

  function removeExperience(idx: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = (prev.experience || []).filter((_, i) => i !== idx);
      return { ...prev, experience: list };
    });
  }

  function moveExperience(idx: number, dir: -1 | 1) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.experience || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      return { ...prev, experience: list };
    });
  }

  function addExpBullet(expIdx: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.experience || [])];
      list[expIdx] = {
        ...list[expIdx],
        bullets: [...(list[expIdx].bullets || []), '']
      };
      return { ...prev, experience: list };
    });
  }

  function updateExpBullet(expIdx: number, bulletIdx: number, val: string) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.experience || [])];
      const bullets = [...(list[expIdx].bullets || [])];
      bullets[bulletIdx] = val;
      list[expIdx] = { ...list[expIdx], bullets };
      return { ...prev, experience: list };
    });
  }

  function removeExpBullet(expIdx: number, bulletIdx: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.experience || [])];
      const bullets = (list[expIdx].bullets || []).filter((_, i) => i !== bulletIdx);
      list[expIdx] = { ...list[expIdx], bullets };
      return { ...prev, experience: list };
    });
  }

  // Skills Handlers
  function addSkill(skillName: string) {
    const trimmed = skillName.trim();
    if (!trimmed) return;
    setCurrent(prev => {
      if (!prev) return prev;
      const existing = prev.skills || [];
      if (existing.some(s => s.toLowerCase() === trimmed.toLowerCase())) return prev;
      return { ...prev, skills: [...existing, trimmed] };
    });
    setNewSkillInput('');
  }

  function removeSkill(skillIndex: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const skills = (prev.skills || []).filter((_, i) => i !== skillIndex);
      return { ...prev, skills };
    });
  }

  // Education Handlers
  function addEducation() {
    const newEdu: EducationItem = {
      school: '',
      degree: '',
      dates: '',
      location: '',
      details: ''
    };
    setCurrent(prev =>
      prev ? { ...prev, education: [...(prev.education || []), newEdu] } : prev
    );
  }

  function updateEducation(idx: number, patchField: Partial<EducationItem>) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.education || [])];
      const cur = normalizeEducation(list[idx]);
      list[idx] = { ...cur, ...patchField };
      return { ...prev, education: list };
    });
  }

  function removeEducation(idx: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = (prev.education || []).filter((_, i) => i !== idx);
      return { ...prev, education: list };
    });
  }

  function moveEducation(idx: number, dir: -1 | 1) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.education || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      return { ...prev, education: list };
    });
  }

  // Projects Handlers
  function addProject() {
    const newProj: ProjectItem = {
      name: '',
      role: '',
      link: '',
      dates: '',
      description: '',
      bullets: ['']
    };
    setCurrent(prev =>
      prev ? { ...prev, projects: [...(prev.projects || []), newProj] } : prev
    );
  }

  function updateProject(idx: number, patchField: Partial<ProjectItem>) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.projects || [])];
      const cur = normalizeProject(list[idx]);
      list[idx] = { ...cur, ...patchField };
      return { ...prev, projects: list };
    });
  }

  function removeProject(idx: number) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = (prev.projects || []).filter((_, i) => i !== idx);
      return { ...prev, projects: list };
    });
  }

  function moveProject(idx: number, dir: -1 | 1) {
    setCurrent(prev => {
      if (!prev) return prev;
      const list = [...(prev.projects || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      return { ...prev, projects: list };
    });
  }

  // Reliable DOCX Download (Live State Draft Export)
  async function downloadDocx() {
    if (!current) return;
    setBusy(true);
    try {
      // Send current live reactive draft state to export endpoint
      const res = await fetch(`http://localhost:4000/api/resumes/export/docx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(current)
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to export DOCX document');
      }
      const blob = await res.blob();
      const safeTitle = (current.title || current.profile?.fullName || 'resume')
        .trim()
        .replace(/[^a-zA-Z0-9_\-]/g, '_');
      const filename = `${safeTitle || 'resume'}.docx`;

      const url = window.URL.createObjectURL(blob);
      downloadBlob(blob, filename);

      message('DOCX resume for Microsoft Word exported successfully.');
    } catch (err: any) {
      console.error('DOCX export error:', err);
      message(err.message || 'DOCX export failed.');
    } finally {
      setBusy(false);
    }
  }

  // Reliable PDF Download (High DPI Vector-sharp Canvas to PDF)
  async function downloadPdf() {
    const element = document.getElementById('resume-preview-node');
    if (!element) {
      window.print();
      return;
    }
    setBusy(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      const canvas = await (html2canvas as any)(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4'
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgData = canvas.toDataURL('image/png');

      let heightLeft = pdfHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      const safeTitle = (current?.title || current?.profile?.fullName || 'resume')
        .trim()
        .replace(/[^a-zA-Z0-9_\-]/g, '_');
      const filename = `${safeTitle || 'resume'}.pdf`;

      // Export as Blob and trigger safe download via Data URI
      const pdfBlob = pdf.output('blob');
      downloadBlob(pdfBlob, filename);

      message('PDF resume exported successfully.');
    } catch (err) {
      console.error('PDF canvas export failed, invoking print:', err);
      window.print();
    } finally {
      setBusy(false);
    }
  }

  // Export & Save to Google Drive / Docs
  async function exportToGoogleDrive() {
    if (!current) return;
    const safeTitle = (current?.title || current?.profile?.fullName || 'resume')
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '_');
    const filename = `${safeTitle || 'resume'}.pdf`;
    setLastExportedFile(filename);

    // First download the vector-clean PDF
    await downloadPdf();
    setDriveModalOpen(true);
  }

  // Analysis Handlers
  async function analyzeText() {
    setBusy(true);
    setSuggestions(null);
    try {
      const data = await api<{ analysis: any }>('/analyze/text', json('POST', { text: resumeText, jobDescription }));
      setAnalysis(data.analysis);
    } catch (e: any) {
      message(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadResume(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.append('resume', file);
    setBusy(true);
    setUploadProgress('Extracting resume content (running OCR for scanned/image documents)...');
    try {
      const data = await api<{ text: string; analysis: any; filename: string; ocrUsed?: boolean }>('/analyze/upload', {
        method: 'POST',
        body: form
      });
      setResumeText(data.text);
      setAnalysis(data.analysis);
      if (data.ocrUsed) {
        message(`Analyzed ${data.filename} with OCR text extraction.`);
      } else {
        message(`Analyzed ${data.filename}.`);
      }
    } catch (e: any) {
      message(e.message);
    } finally {
      setBusy(false);
      setUploadProgress(null);
    }
  }

  async function getSuggestions() {
    setBusy(true);
    setAiError(null);
    try {
      const data = await api<{ suggestions: any }>(
        '/analyze/ai-suggestions',
        json('POST', { text: resumeText, jobDescription })
      );
      setSuggestions(data.suggestions);
    } catch (e: any) {
      setAiError(e.message || 'AI suggestions request failed.');
      message(e.message);
    } finally {
      setBusy(false);
    }
  }

  const scoreColor = useMemo(
    () => (analysis?.score >= 75 ? 'good' : analysis?.score >= 50 ? 'mid' : 'low'),
    [analysis]
  );

  if (!user) {
    return (
      <main className="auth-shell">
        <div className="auth-brand">
          <div className="brand-icon">
            <FileText size={25} />
          </div>
          <span>
            Resume<span className="accent">IQ</span>
          </span>
        </div>
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="eyebrow">
            <Sparkles size={15} /> CAREER TOOLS, REIMAGINED
          </div>
          <h1 id="auth-title">
            {authMode === 'login' ? 'Sign in to ResumeIQ' : 'Create your ResumeIQ account'}
          </h1>
          <p className="muted">
            {authMode === 'login'
              ? 'Access your saved resumes, custom templates, and AI optimization tools.'
              : 'Sign up to build, analyze, and securely store your professional resumes.'}
          </p>

          {/* Mode Switcher Tabs */}
          <div className="auth-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              className={`auth-mode-tab ${authMode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              className={`auth-mode-tab ${authMode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
            >
              Create Account
            </button>
          </div>

          {/* Explanatory Security Note (Requirement 13) */}
          <div className="auth-security-notice">
            <Lock size={15} style={{ color: '#6d5dfc', flexShrink: 0, marginTop: 1 }} />
            <span>
              <strong>ResumeIQ Security:</strong> The password you enter is strictly for your ResumeIQ account. Never enter your actual Google, Gmail, or personal email inbox password.
            </span>
          </div>

          {/* Inline Error Alert Banner */}
          {authError && (
            <div className="auth-error-banner" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={submitAuth} className="stack" noValidate>
            {authMode === 'register' && (
              <label>
                Full name
                <input
                  required
                  maxLength={100}
                  value={auth.name}
                  onChange={e => {
                    setAuth({ ...auth, name: e.target.value });
                    if (authError) setAuthError(null);
                  }}
                  placeholder="e.g. Alex Morgan"
                  autoComplete="name"
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                required
                value={auth.email}
                onChange={e => {
                  setAuth({ ...auth, email: e.target.value });
                  if (authError) setAuthError(null);
                }}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>

            <label>
              {authMode === 'register' ? 'Choose a ResumeIQ password' : 'ResumeIQ password'}
              <div className="password-toggle-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={authMode === 'register' ? 10 : 1}
                  value={auth.password}
                  onChange={e => {
                    setAuth({ ...auth, password: e.target.value });
                    if (authError) setAuthError(null);
                  }}
                  placeholder={authMode === 'register' ? 'Choose at least 10 characters' : 'Enter your ResumeIQ password'}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {authMode === 'register' && (
                <span className={`password-req-hint ${auth.password.length >= 10 ? 'valid' : ''}`}>
                  {auth.password.length >= 10 ? (
                    <>
                      <CheckCircle2 size={13} /> Minimum 10 characters requirement met
                    </>
                  ) : (
                    `Requirement: at least 10 characters (${auth.password.length}/10)`
                  )}
                </span>
              )}
            </label>

            <button className="primary full" disabled={busy} type="submit">
              {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in to ResumeIQ' : 'Create ResumeIQ account'}{' '}
              <ArrowRight size={17} />
            </button>
          </form>

          <p className="auth-switch">
            {authMode === 'login' ? 'New to ResumeIQ?' : 'Already have a ResumeIQ account?'}{' '}
            <button
              className="link"
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'register' : 'login');
                setAuthError(null);
              }}
            >
              {authMode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>

          <div className="privacy-note">
            <CheckCircle2 size={15} /> Your resumes and uploads remain private to your account.
          </div>
        </section>
        <p className="auth-footer">AI-powered career tools · Secure email & password authentication</p>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`} aria-label="Main Navigation">
        <div className="brand">
          <div className="brand-icon">
            <FileText size={22} />
          </div>
          <span>
            Resume<span className="accent">IQ</span>
          </span>
          <button className="icon-btn mobile-close" aria-label="Close navigation sidebar" onClick={() => setMobileNav(false)}>
            <X />
          </button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          <button
            className={view === 'dashboard' ? 'nav-item active' : 'nav-item'}
            onClick={() => {
              setView('dashboard');
              setMobileNav(false);
            }}
          >
            <LayoutDashboard size={18} /> Dashboard
          </button>
          <button
            className={view === 'builder' ? 'nav-item active' : 'nav-item'}
            onClick={() => {
              if (!current) newResume();
              else setView('builder');
              setMobileNav(false);
            }}
          >
            <FileText size={18} /> Resume builder
          </button>
          <button
            className={view === 'analyzer' ? 'nav-item active' : 'nav-item'}
            onClick={() => {
              setView('analyzer');
              setMobileNav(false);
            }}
          >
            <SearchCheck size={18} /> Resume analyzer
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="user-chip">
            <div className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</div>
            <div className="user-details">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <button
              className="icon-btn"
              title="Privacy & Data Controls"
              aria-label="Account privacy and data controls"
              onClick={() => setPrivacyOpen(true)}
            >
              <ShieldCheck size={17} />
            </button>
            <button
              className="icon-btn"
              title="Sign out"
              aria-label="Sign out of account"
              onClick={logout}
            >
              <LogOut size={17} />
            </button>
          </div>
          <p className="sidebar-foot">Make your next move count.</p>
        </div>
      </aside>

      <main id="main-content" className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu" aria-label="Open navigation sidebar" onClick={() => setMobileNav(true)}>
            <Menu />
          </button>
          <div>
            <span className="breadcrumb">Workspace</span>
            <span className="crumb-sep"> / </span>
            <strong>
              {view === 'dashboard' ? 'Overview' : view === 'builder' ? 'Resume builder' : 'Resume analyzer'}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="status-dot"></span>
            <span className="muted small">Workspace ready</span>
            <div className="avatar tiny" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>

        {notice && (
          <div className="toast" role="status" aria-live="polite">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{notice}</span>
            <button onClick={() => setNotice('')} className="icon-btn" aria-label="Dismiss message">
              <X size={15} />
            </button>
          </div>
        )}

        {/* DASHBOARD VIEW */}
        {view === 'dashboard' && (
          <section className="page">
            <div className="hero">
              <div>
                <div className="eyebrow">
                  <Sparkles size={15} /> YOUR CAREER, ELEVATED
                </div>
                <h1>
                  Make your experience
                  <br />
                  <span className="gradient-text">impossible to overlook.</span>
                </h1>
                <p>
                  Build a sharper resume, understand your strengths, and take your next career step with confidence.
                </p>
                <div className="hero-actions">
                  <button className="primary" onClick={newResume}>
                    <Plus size={18} /> Create a resume
                  </button>
                  <button className="secondary" onClick={() => setView('analyzer')}>
                    <SearchCheck size={17} /> Analyze a resume
                  </button>
                </div>
              </div>
              <div className="hero-art">
                <div className="orbit orbit-one"></div>
                <div className="orbit orbit-two"></div>
                <div className="floating-doc">
                  <div className="doc-top">
                    <div className="doc-avatar"></div>
                    <div>
                      <b></b>
                      <i></i>
                    </div>
                  </div>
                  <div className="doc-line wide"></div>
                  <div className="doc-line"></div>
                  <div className="doc-section">EXPERIENCE</div>
                  <div className="doc-line wide"></div>
                  <div className="doc-line"></div>
                  <div className="doc-section">SKILLS</div>
                  <div className="skill-pills">
                    <i></i>
                    <i></i>
                    <i></i>
                  </div>
                  <div className="score-bubble">
                    <Sparkles size={15} />
                    <span>
                      <b>ResumeIQ</b>
                      <small>One step closer</small>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Your workspace</h2>
                <p className="muted">Everything you need to move forward.</p>
              </div>
              <button className="text-action" onClick={newResume}>
                New resume <ArrowRight size={15} />
              </button>
            </div>

            <div className="stat-grid">
              <div className="stat-card">
                <div className="stat-icon lavender">
                  <FileText />
                </div>
                <span>Saved resumes</span>
                <strong>{resumes.length}</strong>
                <small>Private to your account</small>
              </div>
              <div className="stat-card">
                <div className="stat-icon mint">
                  <SearchCheck />
                </div>
                <span>Analysis workspace</span>
                <strong>Ready</strong>
                <small>Review your resume anytime</small>
              </div>
              <div className="stat-card">
                <div className="stat-icon peach">
                  <WandSparkles />
                </div>
                <span>Professional templates</span>
                <strong>5 Active</strong>
                <small>ATS, Executive, Modern, Tech, Minimal</small>
              </div>
            </div>

            <div className="section-heading resume-heading">
              <div>
                <h2>Your resumes</h2>
                <p className="muted">Pick up where you left off.</p>
              </div>
            </div>

            {resumes.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <FileText size={25} />
                </div>
                <h3>Your next opportunity starts with a first draft.</h3>
                <p>Create your first resume and tailor it to the role you want.</p>
                <button className="primary" onClick={newResume}>
                  <Plus size={17} /> Create your first resume
                </button>
              </div>
            ) : (
              <div className="resume-grid">
                {resumes.map(r => (
                  <article className="resume-card" key={r._id}>
                    <div className="resume-preview">
                      <div className="mini-paper">
                        <b>{r.profile?.fullName || 'Your Name'}</b>
                        <i>{r.profile?.headline || 'Professional title'}</i>
                        <hr />
                        <small>SUMMARY</small>
                        <div></div>
                        <div></div>
                        <small>EXPERIENCE</small>
                        <div></div>
                        <div></div>
                      </div>
                      <span className="template-tag">{(r.template || 'ats').toUpperCase()}</span>
                    </div>
                    <div className="resume-card-foot">
                      <div>
                        <h3>{r.title}</h3>
                        <p>Updated {new Date((r as any).updatedAt || Date.now()).toLocaleDateString()}</p>
                      </div>
                      <button className="icon-btn" title="Delete resume" onClick={() => deleteResume(r._id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <button className="card-open" onClick={() => openResume(r._id)}>
                      Open resume <ArrowRight size={15} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* BUILDER VIEW */}
        {view === 'builder' && current && (
          <section className="page">
            <div className="page-title-row">
              <div>
                <div className="eyebrow">RESUME WORKSPACE</div>
                <h1>Build your story.</h1>
                <p className="muted">Keep it clear, specific, and true to your experience.</p>
              </div>
              <div className="export-toolbar-group">
                <button className="primary" onClick={saveResume} disabled={busy}>
                  <CheckCircle2 size={16} /> {busy ? 'Saving…' : 'Save resume'}
                </button>
              </div>
            </div>

            <div className="builder-layout">
              <div className="editor-panel">
                {/* 01: FIVE TEMPLATES */}
                <div className="panel-heading" style={{ marginTop: 0 }}>
                  <div className="number-icon">01</div>
                  <div>
                    <h2>Professional template</h2>
                    <p>Select from 5 vetted, print-safe layout styles.</p>
                  </div>
                </div>

                <div className="template-choices">
                  {(['ats', 'modern', 'minimal', 'executive', 'tech'] as ResumeTemplate[]).map(t => (
                    <button
                      key={t}
                      type="button"
                      className={`template-choice ${current.template === t ? 'selected' : ''}`}
                      onClick={() => patch('template', t)}
                    >
                      <div className={`template-swatch ${t}`}>
                        <i></i>
                        <i></i>
                        <i></i>
                      </div>
                      <span>{t.toUpperCase()}</span>
                      {current.template === t && <CheckCircle2 size={14} />}
                    </button>
                  ))}
                </div>

                {/* 02: PERSONAL DETAILS */}
                <div className="panel-heading">
                  <div className="number-icon">02</div>
                  <div>
                    <h2>Personal details</h2>
                    <p>How employers can reach you.</p>
                  </div>
                </div>
                <div className="form-grid">
                  <label>
                    Resume document title
                    <input
                      value={current.title || ''}
                      onChange={e => patch('title', e.target.value)}
                      maxLength={120}
                      placeholder="e.g. Senior Software Engineer Resume"
                    />
                  </label>
                  <label>
                    Full name
                    <input
                      value={current.profile?.fullName || ''}
                      onChange={e => patchProfile('fullName', e.target.value)}
                      placeholder="Jane Doe"
                    />
                  </label>
                  <label>
                    Professional headline / title
                    <input
                      value={current.profile?.headline || ''}
                      onChange={e => patchProfile('headline', e.target.value)}
                      placeholder="Senior Full Stack Engineer"
                    />
                  </label>
                  <label>
                    Email address
                    <input
                      value={current.profile?.email || ''}
                      onChange={e => patchProfile('email', e.target.value)}
                      type="email"
                      placeholder="jane@example.com"
                    />
                  </label>
                  <label>
                    Phone number
                    <input
                      value={current.profile?.phone || ''}
                      onChange={e => patchProfile('phone', e.target.value)}
                      placeholder="+1 (555) 019-2834"
                    />
                  </label>
                  <label>
                    Location
                    <input
                      value={current.profile?.location || ''}
                      onChange={e => patchProfile('location', e.target.value)}
                      placeholder="San Francisco, CA"
                    />
                  </label>
                  <label>
                    LinkedIn URL
                    <input
                      value={current.profile?.linkedin || ''}
                      onChange={e => patchProfile('linkedin', e.target.value)}
                      placeholder="linkedin.com/in/janedoe"
                    />
                  </label>
                  <label>
                    GitHub URL
                    <input
                      value={current.profile?.github || ''}
                      onChange={e => patchProfile('github', e.target.value)}
                      placeholder="github.com/janedoe"
                    />
                  </label>
                  <label style={{ gridColumn: 'span 2' }}>
                    Personal Website / Portfolio
                    <input
                      value={current.profile?.website || ''}
                      onChange={e => patchProfile('website', e.target.value)}
                      placeholder="https://janedoe.dev"
                    />
                  </label>
                </div>

                {/* 03: PROFESSIONAL SUMMARY */}
                <div className="panel-heading">
                  <div className="number-icon">03</div>
                  <div>
                    <h2>Professional summary</h2>
                    <p>Give a clear snapshot of what you bring.</p>
                  </div>
                </div>
                <label>
                  Summary ({current.summary?.length || 0}/3000 chars)
                  <textarea
                    rows={4}
                    maxLength={3000}
                    value={current.summary || ''}
                    onChange={e => patch('summary', e.target.value)}
                    placeholder="Summarize your strengths, career trajectory, core technical domain, and notable achievements…"
                  />
                </label>

                {/* 04: WORK EXPERIENCE */}
                <div className="panel-heading">
                  <div className="number-icon">04</div>
                  <div>
                    <h2>Work experience</h2>
                    <p>Highlight your responsibilities, leadership, and quantitative results.</p>
                  </div>
                </div>

                <div className="editor-card-list">
                  {(current.experience || []).map((exp, expIdx) => (
                    <div className="editor-item-card" key={expIdx}>
                      <div className="editor-item-card-header">
                        <span>
                          <Briefcase size={14} style={{ display: 'inline', marginRight: 5 }} />
                          {exp.role || exp.company ? `${exp.role || 'Role'} at ${exp.company || 'Company'}` : `Position #${expIdx + 1}`}
                        </span>
                        <div className="editor-item-card-controls">
                          <button
                            className="icon-btn"
                            title="Move up"
                            disabled={expIdx === 0}
                            onClick={() => moveExperience(expIdx, -1)}
                          >
                            <ChevronUp size={15} />
                          </button>
                          <button
                            className="icon-btn"
                            title="Move down"
                            disabled={expIdx === (current.experience || []).length - 1}
                            onClick={() => moveExperience(expIdx, 1)}
                          >
                            <ChevronDown size={15} />
                          </button>
                          <button
                            className="icon-btn"
                            title="Remove role"
                            onClick={() => removeExperience(expIdx)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="form-grid" style={{ marginBottom: 12 }}>
                        <label>
                          Job title / role
                          <input
                            value={exp.role || ''}
                            onChange={e => updateExperience(expIdx, { role: e.target.value })}
                            placeholder="e.g. Senior Software Engineer"
                          />
                        </label>
                        <label>
                          Company / organization
                          <input
                            value={exp.company || ''}
                            onChange={e => updateExperience(expIdx, { company: e.target.value })}
                            placeholder="e.g. Stripe Inc."
                          />
                        </label>
                        <label>
                          Dates / timeframe
                          <input
                            value={exp.dates || ''}
                            onChange={e => updateExperience(expIdx, { dates: e.target.value })}
                            placeholder="e.g. Mar 2022 – Present"
                          />
                        </label>
                        <label>
                          Location
                          <input
                            value={exp.location || ''}
                            onChange={e => updateExperience(expIdx, { location: e.target.value })}
                            placeholder="e.g. San Francisco, CA (Hybrid)"
                          />
                        </label>
                      </div>

                      <label style={{ fontSize: 11, fontWeight: 700, color: '#555770' }}>
                        Key accomplishments & bullet points
                      </label>
                      <div className="bullet-list-builder">
                        {(exp.bullets || []).map((b, bIdx) => (
                          <React.Fragment key={bIdx}>
                            <div className="bullet-row">
                              <span style={{ color: '#9a9caf', fontSize: 13 }}>•</span>
                              <input
                                value={b}
                                onChange={e => updateExpBullet(expIdx, bIdx, e.target.value)}
                                placeholder="Action verb + Context + Metric/Result (e.g. Designed and scaled distributed ingestion pipeline, processing 2M events/sec)"
                              />
                              <button
                                type="button"
                                className="inline-ai-trigger"
                                title="Rewrite bullet with AI (STAR method)"
                                disabled={busy || !b.trim()}
                                onClick={() => triggerAiBulletRewrite(expIdx, bIdx, b, exp.role)}
                              >
                                <WandSparkles size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Delete bullet"
                                onClick={() => removeExpBullet(expIdx, bIdx)}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            {activeRewrite?.expIdx === expIdx && activeRewrite?.bulletIdx === bIdx && (
                              <div className="inline-rewrite-box">
                                <div className="rewrite-card-badge">
                                  <Sparkles size={11} style={{ display: 'inline', marginRight: 4 }} />
                                  Suggested Active Rewrite ({activeRewrite.rewrite.actionVerbUsed || 'Active Phrasing'})
                                </div>
                                <div className="rewrite-new">{activeRewrite.rewrite.rewritten}</div>
                                <div className="rewrite-explanation">{activeRewrite.rewrite.explanation}</div>
                                {activeRewrite.rewrite.metricPrompt && (
                                  <div className="rewrite-metric-prompt">
                                    ⚠️ Truth Check: {activeRewrite.rewrite.metricPrompt}
                                  </div>
                                )}
                                <div className="rewrite-actions">
                                  <button
                                    type="button"
                                    className="rewrite-btn-apply"
                                    onClick={() => {
                                      updateExpBullet(expIdx, bIdx, activeRewrite.rewrite.rewritten);
                                      setActiveRewrite(null);
                                      message('Bullet point updated with approved AI rewrite.');
                                    }}
                                  >
                                    <CheckCircle2 size={13} /> Approve & Replace
                                  </button>
                                  <button
                                    type="button"
                                    className="rewrite-btn-copy"
                                    onClick={() => {
                                      navigator.clipboard.writeText(activeRewrite.rewrite.rewritten);
                                      message('Copied rewrite to clipboard.');
                                    }}
                                  >
                                    Copy
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    onClick={() => setActiveRewrite(null)}
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              </div>
                            )}
                          </React.Fragment>
                        ))}
                        <button
                          type="button"
                          className="add-bullet-btn"
                          onClick={() => addExpBullet(expIdx)}
                        >
                          <Plus size={13} /> Add bullet point
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="add-section-btn" onClick={addExperience}>
                    <Plus size={16} /> Add work experience
                  </button>
                </div>

                {/* 05: SKILLS */}
                <div className="panel-heading">
                  <div className="number-icon">05</div>
                  <div>
                    <h2>Core skills & competencies</h2>
                    <p>Add technical languages, tools, frameworks, and domain expertise.</p>
                  </div>
                </div>

                <div className="skill-tag-box">
                  <div className="skill-chips-wrap">
                    {(current.skills || []).map((sk, skIdx) => (
                      <span className="skill-chip" key={skIdx}>
                        {sk}
                        <button type="button" onClick={() => removeSkill(skIdx)}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                    {(current.skills || []).length === 0 && (
                      <span className="muted small" style={{ lineHeight: '28px' }}>
                        No skills added yet. Type a skill below or click suggestions.
                      </span>
                    )}
                  </div>

                  <div className="skill-input-row">
                    <input
                      value={newSkillInput}
                      onChange={e => setNewSkillInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkill(newSkillInput);
                        }
                      }}
                      placeholder="Type a skill and press Enter (e.g. Next.js, Kubernetes)"
                    />
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => addSkill(newSkillInput)}
                    >
                      <Plus size={15} /> Add
                    </button>
                  </div>

                  <div className="skill-suggest-list">
                    <span style={{ fontSize: 10, color: '#888a9e', alignSelf: 'center', marginRight: 4 }}>
                      Suggestions:
                    </span>
                    {SUGGESTED_SKILLS.filter(s => !(current.skills || []).includes(s)).slice(0, 10).map(s => (
                      <button
                        type="button"
                        key={s}
                        className="skill-suggest-chip"
                        onClick={() => addSkill(s)}
                      >
                        + {s}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 06: EDUCATION */}
                <div className="panel-heading">
                  <div className="number-icon">06</div>
                  <div>
                    <h2>Education & credentials</h2>
                    <p>Degrees, universities, honors, and coursework.</p>
                  </div>
                </div>

                <div className="editor-card-list">
                  {(current.education || []).map((eduItem, eduIdx) => {
                    const edu = normalizeEducation(eduItem);
                    return (
                      <div className="editor-item-card" key={eduIdx}>
                        <div className="editor-item-card-header">
                          <span>
                            <GraduationCap size={14} style={{ display: 'inline', marginRight: 5 }} />
                            {edu.degree || edu.school ? `${edu.degree || 'Degree'} — ${edu.school || 'School'}` : `Education #${eduIdx + 1}`}
                          </span>
                          <div className="editor-item-card-controls">
                            <button
                              className="icon-btn"
                              title="Move up"
                              disabled={eduIdx === 0}
                              onClick={() => moveEducation(eduIdx, -1)}
                            >
                              <ChevronUp size={15} />
                            </button>
                            <button
                              className="icon-btn"
                              title="Move down"
                              disabled={eduIdx === (current.education || []).length - 1}
                              onClick={() => moveEducation(eduIdx, 1)}
                            >
                              <ChevronDown size={15} />
                            </button>
                            <button
                              className="icon-btn"
                              title="Remove education"
                              onClick={() => removeEducation(eduIdx)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        <div className="form-grid">
                          <label>
                            Degree / Certificate
                            <input
                              value={edu.degree}
                              onChange={e => updateEducation(eduIdx, { degree: e.target.value })}
                              placeholder="e.g. B.S. in Computer Science"
                            />
                          </label>
                          <label>
                            Institution / University
                            <input
                              value={edu.school}
                              onChange={e => updateEducation(eduIdx, { school: e.target.value })}
                              placeholder="e.g. University of California, Berkeley"
                            />
                          </label>
                          <label>
                            Dates / Year
                            <input
                              value={edu.dates}
                              onChange={e => updateEducation(eduIdx, { dates: e.target.value })}
                              placeholder="e.g. 2018 – 2022"
                            />
                          </label>
                          <label>
                            Location
                            <input
                              value={edu.location || ''}
                              onChange={e => updateEducation(eduIdx, { location: e.target.value })}
                              placeholder="e.g. Berkeley, CA"
                            />
                          </label>
                          <label style={{ gridColumn: 'span 2' }}>
                            Honors, GPA, or Coursework
                            <input
                              value={edu.details || ''}
                              onChange={e => updateEducation(eduIdx, { details: e.target.value })}
                              placeholder="e.g. GPA 3.9/4.0 · Dean's List · Distributed Systems"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                  <button type="button" className="add-section-btn" onClick={addEducation}>
                    <Plus size={16} /> Add education entry
                  </button>
                </div>

                {/* 07: PROJECTS */}
                <div className="panel-heading">
                  <div className="number-icon">07</div>
                  <div>
                    <h2>Key projects</h2>
                    <p>Notable applications, open source contributions, and technical achievements.</p>
                  </div>
                </div>

                <div className="editor-card-list">
                  {(current.projects || []).map((projItem, projIdx) => {
                    const proj = normalizeProject(projItem);
                    return (
                      <div className="editor-item-card" key={projIdx}>
                        <div className="editor-item-card-header">
                          <span>
                            <Code2 size={14} style={{ display: 'inline', marginRight: 5 }} />
                            {proj.name ? proj.name : `Project #${projIdx + 1}`}
                          </span>
                          <div className="editor-item-card-controls">
                            <button
                              className="icon-btn"
                              title="Move up"
                              disabled={projIdx === 0}
                              onClick={() => moveProject(projIdx, -1)}
                            >
                              <ChevronUp size={15} />
                            </button>
                            <button
                              className="icon-btn"
                              title="Move down"
                              disabled={projIdx === (current.projects || []).length - 1}
                              onClick={() => moveProject(projIdx, 1)}
                            >
                              <ChevronDown size={15} />
                            </button>
                            <button
                              className="icon-btn"
                              title="Remove project"
                              onClick={() => removeProject(projIdx)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        <div className="form-grid">
                          <label>
                            Project name
                            <input
                              value={proj.name}
                              onChange={e => updateProject(projIdx, { name: e.target.value })}
                              placeholder="e.g. ResumeIQ Platform"
                            />
                          </label>
                          <label>
                            Role / Subtitle
                            <input
                              value={proj.role || ''}
                              onChange={e => updateProject(projIdx, { role: e.target.value })}
                              placeholder="e.g. Lead Full Stack Architect"
                            />
                          </label>
                          <label>
                            Link / Repository URL
                            <input
                              value={proj.link || ''}
                              onChange={e => updateProject(projIdx, { link: e.target.value })}
                              placeholder="https://github.com/org/project"
                            />
                          </label>
                          <label>
                            Dates / Year
                            <input
                              value={proj.dates || ''}
                              onChange={e => updateProject(projIdx, { dates: e.target.value })}
                              placeholder="e.g. 2024"
                            />
                          </label>
                          <label style={{ gridColumn: 'span 2' }}>
                            Description & Technologies Used
                            <textarea
                              rows={2}
                              value={proj.description || ''}
                              onChange={e => updateProject(projIdx, { description: e.target.value })}
                              placeholder="Summary of the project purpose, architecture, and tech stack…"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                  <button type="button" className="add-section-btn" onClick={addProject}>
                    <Plus size={16} /> Add project
                  </button>
                </div>

                <button className="primary full" onClick={saveResume} disabled={busy} style={{ marginTop: 22 }}>
                  {busy ? 'Saving…' : 'Save changes'} <CheckCircle2 size={17} />
                </button>
              </div>

              {/* LIVE PREVIEW & EXPORT PANEL */}
              <div className="preview-panel">
                <div className="preview-toolbar">
                  <span>
                    <span className="status-dot"></span> LIVE PREVIEW ({(current.template || 'ats').toUpperCase()})
                  </span>
                  <div className="export-toolbar-group">
                    <button
                      type="button"
                      className="export-btn"
                      title="Download Word (.docx) document"
                      onClick={downloadDocx}
                      disabled={busy}
                    >
                      <FileDown size={14} /> Word (.docx)
                    </button>
                    <button
                      type="button"
                      className="export-btn"
                      title="Download vector PDF document"
                      onClick={downloadPdf}
                      disabled={busy}
                    >
                      <Download size={14} /> PDF
                    </button>
                    <button
                      type="button"
                      className="export-btn"
                      title="Export and open in Google Drive or Google Docs"
                      onClick={exportToGoogleDrive}
                      disabled={busy}
                      style={{ color: '#1a73e8', borderColor: '#d2e3fc', background: '#f8fafd' }}
                    >
                      <Cloud size={14} /> Google Drive
                    </button>
                    <button
                      type="button"
                      className="export-btn primary-action"
                      title="Print or Save via Browser"
                      onClick={() => window.print()}
                    >
                      <Printer size={14} /> Print
                    </button>
                  </div>
                </div>

                <div id="resume-preview-node">
                  <ResumePreview resume={current} />
                </div>
                <p className="preview-tip">
                  Tip: Export as DOCX for Word editing or use PDF/Print for vector-sharp applications.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ANALYZER VIEW */}
        {view === 'analyzer' && (
          <section className="page">
            <div className="page-title-row">
              <div>
                <div className="eyebrow">AI-POWERED REVIEW</div>
                <h1>Know your resume’s strengths.</h1>
                <p className="muted">Get a transparent quality check and practical next steps.</p>
              </div>
            </div>
            <div className="analyzer-layout">
              <div className="analyzer-input panel">
                <div className="panel-heading">
                  <div className="number-icon">
                    <Upload size={17} />
                  </div>
                  <div>
                    <h2>Upload your resume</h2>
                    <p>PDF, DOCX, PNG, JPG (Scanned & Image support) · Maximum 5 MB</p>
                  </div>
                </div>
                <label className="upload-zone">
                  <Upload size={24} />
                  <strong>Choose a resume file</strong>
                  <span>PDF, DOCX, or Image (PNG, JPG, Scanned PDF)</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp"
                    onChange={e => uploadResume(e.target.files?.[0])}
                  />
                </label>
                {uploadProgress && (
                  <div style={{ marginTop: '0.75rem', padding: '0.65rem 0.9rem', background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '8px', color: '#6d28d9', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Sparkles size={16} />
                    <span>{uploadProgress}</span>
                  </div>
                )}
                <div className="or-divider">
                  <span>OR PASTE RESUME TEXT</span>
                </div>
                <label>
                  Resume text
                  <textarea
                    rows={10}
                    value={resumeText}
                    onChange={e => setResumeText(e.target.value)}
                    placeholder="Paste your resume text here…"
                  />
                </label>
                <label>
                  Target job description <span className="muted">(optional)</span>
                  <textarea
                    rows={6}
                    value={jobDescription}
                    onChange={e => setJobDescription(e.target.value)}
                    placeholder="Paste the job description to compare skills and keywords…"
                  />
                </label>
                <button
                  className="primary full"
                  disabled={busy || resumeText.trim().length < 30}
                  onClick={analyzeText}
                >
                  {busy ? 'Analyzing…' : 'Analyze resume'} <ArrowRight size={17} />
                </button>
                <button
                  className="secondary full"
                  disabled={busy || resumeText.trim().length < 30}
                  onClick={getSuggestions}
                >
                  <Sparkles size={17} /> Get AI suggestions
                </button>
                <p className="privacy-note">
                  <CheckCircle2 size={15} /> AI suggestions send the supplied text to your configured AI provider.
                </p>
              </div>

              <div className="analysis-results">
                {!analysis ? (
                  <div className="empty-state analysis-empty">
                    <div className="empty-icon">
                      <SearchCheck size={25} />
                    </div>
                    <h3>Your analysis will appear here.</h3>
                    <p>
                      Upload a resume or paste text to see the score, category breakdown, and recommended
                      improvements.
                    </p>
                    <div className="benefit-list">
                      <span>
                        <CheckCircle2 size={16} /> Transparent scoring rubric
                      </span>
                      <span>
                        <CheckCircle2 size={16} /> Keyword overlap estimate
                      </span>
                      <span>
                        <CheckCircle2 size={16} /> Practical improvement ideas
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="score-card">
                      <div className="score-ring">
                        <div>
                          <strong>{analysis.score}</strong>
                          <span>/100</span>
                        </div>
                      </div>
                      <div>
                        <span className={`score-label ${scoreColor}`}>
                          {analysis.score >= 75
                            ? 'Strong foundation'
                            : analysis.score >= 50
                            ? 'Room to improve'
                            : 'Start with the basics'}
                        </span>
                        <h2>Explainable Resume Score</h2>
                        <p className="muted">
                          Transparent heuristic breakdown of readability, keywords, action phrasing, and metrics.
                        </p>
                      </div>
                    </div>

                    {/* KEYWORD & JOB DESCRIPTION MATCHING */}
                    {(analysis.matchedKeywords?.length > 0 || analysis.missingKeywords?.length > 0) && (
                      <div className="panel keyword-panel">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                          <h2 style={{ margin: 0 }}>Target Job Keyword Alignment</h2>
                          {analysis.keywordOverlapPercentage !== undefined && (
                            <span className="template-tag" style={{ position: 'static', background: '#dcfce7', color: '#166534', fontWeight: 800, padding: '4px 10px' }}>
                              {analysis.keywordOverlapPercentage}% Keyword Match
                            </span>
                          )}
                        </div>
                        <p className="muted" style={{ margin: '0 0 12px' }}>
                          Evaluated against key skills and domain terms in your target job description.
                        </p>

                        {analysis.matchedKeywords?.length > 0 && (
                          <div style={{ marginBottom: 12 }}>
                            <strong style={{ fontSize: 11, color: '#166534', display: 'block', marginBottom: 6 }}>
                              ✓ Matched Keywords ({analysis.matchedKeywords.length}):
                            </strong>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                              {analysis.matchedKeywords.slice(0, 25).map((k: string) => (
                                <span key={k} className="keyword-badge matched">✓ {k}</span>
                              ))}
                            </div>
                          </div>
                        )}

                        {analysis.missingKeywords?.length > 0 && (
                          <div>
                            <strong style={{ fontSize: 11, color: '#92400e', display: 'block', marginBottom: 4 }}>
                              + Missing Keywords ({analysis.missingKeywords.length}):
                            </strong>
                            <p className="muted small" style={{ margin: '0 0 6px' }}>
                              Never fabricate qualifications. Only incorporate terms if you possess genuine, verified experience with them.
                            </p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                              {analysis.missingKeywords.slice(0, 20).map((k: string) => (
                                <span key={k} className="keyword-badge missing">+ {k}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* EXPLAINABLE CATEGORY BREAKDOWN */}
                    <div className="panel category-panel">
                      <div className="section-heading compact">
                        <div>
                          <h2>Transparent Rubric Breakdown</h2>
                          <p className="muted">Each component is measured against established hiring standards.</p>
                        </div>
                      </div>
                      {analysis.categories.map((c: any) => (
                        <div className="category-row" key={c.name}>
                          <div className="category-top">
                            <strong>{c.name}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              {c.status && (
                                <span className={`category-status-pill ${c.status}`}>{c.status}</span>
                              )}
                              <span>
                                {c.score}/{c.max}
                              </span>
                            </div>
                          </div>
                          <div className="progress">
                            <i style={{ width: `${(c.score / c.max) * 100}%` }} />
                          </div>
                          <p>{c.feedback}</p>
                          {c.tips && c.tips.length > 0 && (
                            <ul className="category-tips-list">
                              {c.tips.map((tip: string, tIdx: number) => (
                                <li key={tIdx}>{tip}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* AI PROVIDER NOTICE OR QUOTA BANNER */}
                    {aiError && (
                      <div className="quota-banner">
                        <strong style={{ display: 'block', marginBottom: 4 }}>
                          <AlertCircle size={15} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 4 }} />
                          AI Provider Notice
                        </strong>
                        {aiError}
                      </div>
                    )}

                    {/* AI COACH & USER-APPROVED REWRITES */}
                    {suggestions && (
                      <div className="panel ai-panel">
                        <div className="panel-heading">
                          <div className="number-icon">
                            <Sparkles size={17} />
                          </div>
                          <div>
                            <h2>AI Coach Insights & Approved Rewrites</h2>
                            <p>Review every suggested rewrite before using it. Never fabricate metrics.</p>
                          </div>
                        </div>

                        {suggestions.overallAssessment && (
                          <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, marginBottom: 16, fontSize: 12, color: '#334155', border: '1px solid #e2e8f0', lineHeight: 1.6 }}>
                            <strong style={{ color: '#0f172a', display: 'block', marginBottom: 4 }}>
                              Strategic Executive Assessment:
                            </strong>
                            {suggestions.overallAssessment}
                          </div>
                        )}

                        {suggestions.bulletRewrites && suggestions.bulletRewrites.length > 0 && (
                          <div style={{ margin: '18px 0' }}>
                            <h3 style={{ fontSize: 12, fontWeight: 700, color: '#1e1b4b', marginBottom: 10 }}>
                              User-Approved Bullet Point Rewrites (STAR Method)
                            </h3>
                            {suggestions.bulletRewrites.map((rw: any, rwIdx: number) => (
                              <div className="rewrite-card" key={rwIdx}>
                                <div className="rewrite-card-badge">
                                  <Sparkles size={11} style={{ display: 'inline', marginRight: 4 }} />
                                  Action Verb: {rw.actionVerbUsed || 'Active'}
                                </div>
                                {rw.original && (
                                  <div className="rewrite-original">
                                    <span style={{ fontSize: 9.5, color: '#94a3b8', display: 'block', fontWeight: 700 }}>
                                      ORIGINAL DRAFT:
                                    </span>
                                    {rw.original}
                                  </div>
                                )}
                                <div className="rewrite-new">
                                  <span style={{ fontSize: 9.5, color: '#6d5dfc', display: 'block', fontWeight: 700 }}>
                                    ENHANCED REWRITE:
                                  </span>
                                  {rw.rewritten}
                                </div>
                                <div className="rewrite-explanation">{rw.explanation}</div>
                                {rw.metricPrompt && (
                                  <div className="rewrite-metric-prompt">
                                    ⚠️ Truth Check: {rw.metricPrompt}
                                  </div>
                                )}
                                <div className="rewrite-actions">
                                  <button
                                    type="button"
                                    className="rewrite-btn-copy"
                                    onClick={() => {
                                      navigator.clipboard.writeText(rw.rewritten);
                                      setCopiedRewriteIdx(rwIdx);
                                      setTimeout(() => setCopiedRewriteIdx(null), 2500);
                                      message('Copied rewrite to clipboard.');
                                    }}
                                  >
                                    {copiedRewriteIdx === rwIdx ? <CheckCircle2 size={13} /> : null}
                                    {copiedRewriteIdx === rwIdx ? 'Copied!' : 'Copy Rewrite'}
                                  </button>
                                  {current && (
                                    <button
                                      type="button"
                                      className="rewrite-btn-apply"
                                      onClick={() => {
                                        if (current.experience && current.experience.length > 0) {
                                          const exps = [...current.experience];
                                          exps[0] = {
                                            ...exps[0],
                                            bullets: [...(exps[0].bullets || []), rw.rewritten]
                                          };
                                          patch('experience', exps);
                                          message('Added approved rewrite to your active resume experience.');
                                        } else {
                                          message('Open a resume in builder first to apply rewrites directly.');
                                        }
                                      }}
                                    >
                                      <Plus size={13} /> Add to Active Resume
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {['strengths', 'improvements', 'roleAlignmentTips'].map(
                          k =>
                            Array.isArray(suggestions[k]) &&
                            suggestions[k].length > 0 && (
                              <div className="suggestion-group" key={k}>
                                <h3>
                                  {
                                    (
                                      {
                                        strengths: 'Key Strengths Identified',
                                        improvements: 'Targeted Areas for Improvement',
                                        roleAlignmentTips: 'Role Alignment & Strategic Positioning'
                                      } as any
                                    )[k]
                                  }
                                </h3>
                                <ul>
                                  {suggestions[k].map((s: string, i: number) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                            )
                        )}
                      </div>
                    )}
                    <p className="disclaimer">{analysis.disclaimer}</p>
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        <footer className="app-footer">
          ResumeIQ <span>·</span> Built for your next opportunity <span>·</span> Your story, your future
        </footer>

        {/* PRIVACY & DATA CONTROLS MODAL */}
        {privacyOpen && (
          <div
            className="modal-backdrop"
            onClick={() => setPrivacyOpen(false)}
            role="presentation"
            onKeyDown={e => {
              if (e.key === 'Escape') setPrivacyOpen(false);
            }}
          >
            <div
              className="modal-card"
              onClick={e => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="privacy-modal-title"
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="stat-icon lavender">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h2 id="privacy-modal-title" style={{ margin: 0, fontSize: 16 }}>
                      Privacy & Data Controls
                    </h2>
                    <p style={{ margin: 0, fontSize: 11, color: '#64748b' }}>
                      GDPR & CCPA Compliant Data Portability and Erasure
                    </p>
                  </div>
                </div>
                <button
                  className="icon-btn"
                  aria-label="Close dialog"
                  onClick={() => setPrivacyOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body">
                <div className="privacy-guarantees">
                  <div className="privacy-guarantee">
                    <CheckCircle2 size={16} style={{ color: '#4f46e5', flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>Account Isolation & Ownership</strong>
                      <div style={{ fontSize: 10.5, color: '#4338ca', marginTop: 2 }}>
                        Resumes and analysis results are strictly private and accessible only via your authenticated session.
                      </div>
                    </div>
                  </div>
                  <div className="privacy-guarantee">
                    <CheckCircle2 size={16} style={{ color: '#4f46e5', flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>Zero Secret Leakage</strong>
                      <div style={{ fontSize: 10.5, color: '#4338ca', marginTop: 2 }}>
                        AI keys and sensitive tokens are kept strictly server-side and never bundled into frontend assets.
                      </div>
                    </div>
                  </div>
                  <div className="privacy-guarantee">
                    <CheckCircle2 size={16} style={{ color: '#4f46e5', flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>In-Memory File Processing</strong>
                      <div style={{ fontSize: 10.5, color: '#4338ca', marginTop: 2 }}>
                        Uploaded PDF and DOCX files are parsed in temporary memory buffers and never written to permanent disk storage.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 1: Data Portability Export */}
                <div className="privacy-box">
                  <h3>
                    <FileJson size={16} style={{ color: '#6d5dfc' }} />
                    Export Your Data (GDPR Article 20)
                  </h3>
                  <p>
                    Download a complete, machine-readable JSON archive of your account profile, metadata, and all saved resumes.
                  </p>
                  <div>
                    <button
                      className="secondary"
                      onClick={exportAccountData}
                      disabled={busy}
                      style={{ fontSize: 11 }}
                    >
                      <Download size={15} /> Export Account Data (JSON)
                    </button>
                  </div>
                </div>

                {/* Section 2: Account Deletion */}
                <div className="privacy-box danger">
                  <h3>
                    <Trash2 size={16} style={{ color: '#dc2626' }} />
                    Permanent Data Deletion (Right to be Forgotten)
                  </h3>
                  <p>
                    Permanently delete your user profile, credentials, and all resumes from our database. This operation is immediate and cannot be undone.
                  </p>
                  <div>
                    {!deleteConfirmStep ? (
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => {
                          setDeleteConfirmStep(true);
                          setDeleteConfirmText('');
                        }}
                        disabled={busy}
                      >
                        <Trash2 size={14} /> Delete Account & Resumes
                      </button>
                    ) : (
                      <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 8, padding: 12, marginTop: 10 }}>
                        <p style={{ margin: '0 0 8px', fontSize: 11.5, color: '#9f1239', fontWeight: 600 }}>
                          ⚠️ Please type <code style={{ background: '#ffe4e6', padding: '1px 5px', borderRadius: 3 }}>DELETE</code> below to confirm permanent removal:
                        </p>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <input
                            type="text"
                            value={deleteConfirmText}
                            onChange={e => setDeleteConfirmText(e.target.value)}
                            placeholder="Type DELETE"
                            style={{ padding: '7px 10px', fontSize: 12, border: '1px solid #fda4af', borderRadius: 6, flex: 1, minWidth: 120 }}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn-danger"
                            onClick={deleteAccount}
                            disabled={busy || deleteConfirmText.trim() !== 'DELETE'}
                            style={{ padding: '7px 14px', fontSize: 11.5, opacity: deleteConfirmText.trim() !== 'DELETE' ? 0.5 : 1 }}
                          >
                            {busy ? 'Deleting…' : 'Permanently Delete'}
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => {
                              setDeleteConfirmStep(false);
                              setDeleteConfirmText('');
                            }}
                            disabled={busy}
                            style={{ padding: '7px 12px', fontSize: 11.5 }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* GOOGLE DRIVE & GOOGLE DOCS EXPORT MODAL */}
        {driveModalOpen && (
          <div
            className="modal-backdrop"
            onClick={() => setDriveModalOpen(false)}
            role="presentation"
            onKeyDown={e => {
              if (e.key === 'Escape') setDriveModalOpen(false);
            }}
          >
            <div
              className="modal-card"
              onClick={e => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="drive-modal-title"
              style={{ maxWidth: 480 }}
            >
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: '#e8f0fe', color: '#1a73e8', display: 'grid', placeItems: 'center' }}>
                    <Cloud size={20} />
                  </div>
                  <div>
                    <h2 id="drive-modal-title" style={{ margin: 0, fontSize: 16 }}>
                      Export to Google Drive
                    </h2>
                    <p style={{ margin: 0, fontSize: 11, color: '#5f6368' }}>
                      Open &amp; edit your resume in Google Drive / Docs
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setDriveModalOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body" style={{ padding: 22, display: 'grid', gap: 16 }}>
                <div style={{ background: '#f8fafd', border: '1px solid #d2e3fc', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#1a73e8', fontWeight: 700, fontSize: 12, marginBottom: 4 }}>
                    <CheckCircle2 size={16} /> Resume file ready: {lastExportedFile || 'resume.pdf'}
                  </div>
                  <p style={{ margin: 0, fontSize: 11.5, color: '#3c4043', lineHeight: 1.5 }}>
                    Your resume has been downloaded to your computer's <strong>Downloads</strong> folder. You can upload it directly to Google Drive or edit it in Google Docs.
                  </p>
                </div>

                <div style={{ display: 'grid', gap: 10 }}>
                  <button
                    type="button"
                    className="primary full"
                    style={{ background: '#1a73e8', borderColor: '#1a73e8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                    onClick={() => window.open('https://drive.google.com/drive/my-drive', '_blank')}
                  >
                    <Cloud size={16} /> Open Google Drive Uploads <ExternalLink size={14} />
                  </button>
                  <button
                    type="button"
                    className="secondary full"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                    onClick={() => window.open('https://docs.google.com/document/create', '_blank')}
                  >
                    <FileText size={16} /> Open New Google Doc <ExternalLink size={14} />
                  </button>
                  <button
                    type="button"
                    className="secondary full"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                    onClick={() => downloadDocx()}
                  >
                    <FileDown size={16} /> Also Download as MS Word (.docx)
                  </button>
                </div>

                <div style={{ fontSize: 11, color: '#70757a', lineHeight: 1.5, background: '#f8f9fa', padding: 10, borderRadius: 8 }}>
                  💡 <strong>Quick tip:</strong> In Google Drive, simply drag the downloaded file into the browser window or click <em>New &gt; File upload</em> to store and share it!
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// 5 DISTINCT PROFESSIONAL & 100% ATS-FRIENDLY TEMPLATES
function ResumePreview({ resume }: { resume: Partial<Resume> }) {
  const p = resume.profile || ({} as ResumeProfile);
  const t = resume.template || 'ats';
  const contacts = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].filter(Boolean);

  const initials = (p.fullName || 'JD')
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'JD';

  // TEMPLATE 4: EXECUTIVE (Two-Column Navy Sidebar Layout as shown in user screenshot)
  if (t === 'executive') {
    return (
      <article className="resume-paper executive" id="resume-document">
        <aside className="exec-sidebar">
          <div className="exec-avatar">{initials}</div>

          <h2>CONTACT</h2>
          <div className="exec-contact-list">
            <p className="exec-contact-item">{p.email || 'email@example.com'}</p>
            <p className="exec-contact-item">{p.phone || '+1 (555) 019-2834'}</p>
            <p className="exec-contact-item">{p.location || 'San Francisco, CA'}</p>
            {p.linkedin && <p className="exec-contact-item">{p.linkedin}</p>}
            {p.github && <p className="exec-contact-item">{p.github}</p>}
            {p.website && <p className="exec-contact-item">{p.website}</p>}
          </div>

          {(resume.skills || []).length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h2>COMPETENCIES</h2>
              <div className="exec-skill-chips">
                {resume.skills?.map((sk, i) => (
                  <span key={i} className="exec-skill-pill">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(resume.education || []).length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h2>EDUCATION</h2>
              {resume.education?.map((edItem, i) => {
                const ed = normalizeEducation(edItem);
                return (
                  <div key={i} className="exec-edu-item">
                    <strong className="exec-edu-degree">{ed.degree}</strong>
                    <div className="exec-edu-school">{ed.school}</div>
                    {ed.dates && <div className="exec-edu-dates">{ed.dates}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        <main className="exec-main">
          <h1>{p.fullName || 'Your Name'}</h1>
          <h3>{p.headline || 'Executive Leadership & Technical Architecture'}</h3>

          {resume.summary && (
            <section style={{ marginBottom: 14 }}>
              <h2>EXECUTIVE SUMMARY</h2>
              <p className="exec-summary-text">{resume.summary}</p>
            </section>
          )}

          {(resume.experience || []).length > 0 && (
            <section style={{ marginBottom: 14 }}>
              <h2>PROFESSIONAL EXPERIENCE</h2>
              {resume.experience?.map((exp, i) => (
                <div key={i} className="resume-item" style={{ marginBottom: 12 }}>
                  <div
                    className="item-header"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}
                  >
                    <strong className="item-title" style={{ fontSize: '10.5px', color: '#0f172a' }}>{exp.role}</strong>
                    <span className="item-date" style={{ fontSize: '9px', color: '#64748b' }}>{exp.dates}</span>
                  </div>
                  <div
                    className="item-sub"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 4 }}
                  >
                    <span className="item-company" style={{ fontSize: '9.5px', color: '#2563eb', fontWeight: 600, fontStyle: 'normal' }}>
                      {exp.company}
                    </span>
                    <span className="item-location" style={{ fontSize: '9px', color: '#64748b' }}>{exp.location}</span>
                  </div>
                  {exp.bullets && exp.bullets.length > 0 && (
                    <ul style={{ margin: '2px 0 0 14px', padding: 0 }}>
                      {exp.bullets.filter(Boolean).map((b, bIdx) => (
                        <li key={bIdx} style={{ fontSize: 9, lineHeight: 1.5, color: '#334155', marginBottom: 2 }}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>
          )}

          {(resume.projects || []).length > 0 && (
            <section style={{ marginBottom: 10 }}>
              <h2>STRATEGIC PROJECTS</h2>
              {resume.projects?.map((prItem, i) => {
                const pr = normalizeProject(prItem);
                return (
                  <div key={i} className="resume-item" style={{ marginBottom: 8 }}>
                    <div
                      className="item-header"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}
                    >
                      <strong className="item-title" style={{ fontSize: '10px', color: '#0f172a' }}>
                        {pr.name}{pr.role ? ` — ${pr.role}` : ''}
                      </strong>
                      <span className="item-date" style={{ fontSize: '9px', color: '#64748b' }}>{pr.dates}</span>
                    </div>
                    {pr.link && (
                      <div className="item-link" style={{ fontSize: '8.5px', color: '#2563eb', margin: '1px 0' }}>{pr.link}</div>
                    )}
                    {pr.description && <p className="item-desc" style={{ margin: '2px 0', fontSize: '9px', color: '#475569' }}>{pr.description}</p>}
                    {pr.bullets && pr.bullets.length > 0 && (
                      <ul style={{ margin: '2px 0 0 14px', padding: 0 }}>
                        {pr.bullets.filter(Boolean).map((b, bIdx) => (
                          <li key={bIdx} style={{ fontSize: 8.5, lineHeight: 1.45, color: '#475569', marginBottom: 2 }}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </main>
      </article>
    );
  }

  // TEMPLATES 1, 2, 3, 5 (Single-column ATS Gold layouts: 'ats', 'modern', 'minimal', 'tech')
  return (
    <article className={`resume-paper ${t}`} id="resume-document">
      {/* HEADER SECTION */}
      <header className="resume-header">
        <h1>{p.fullName || 'Your Name'}</h1>
        <h3 className={t === 'ats' ? 'ats-headline' : ''}>{p.headline || 'Professional Title'}</h3>
        <p className="contact-line">
          {contacts.join('  •  ') || 'email@example.com  •  +1 (555) 019-2834  •  Location'}
        </p>
      </header>

      {/* PROFESSIONAL SUMMARY */}
      {resume.summary && (
        <section className="resume-section section-summary">
          <h2>Professional Summary</h2>
          <p>{resume.summary}</p>
        </section>
      )}

      {/* CORE COMPETENCIES / SKILLS */}
      {(resume.skills || []).length > 0 && (
        <section className="resume-section section-skills">
          <h2>
            {t === 'tech'
              ? 'Technical Skills & Tooling'
              : 'Core Competencies'}
          </h2>
          {t === 'modern' ? (
            <div className="skill-pills-display">
              {resume.skills?.map((sk, i) => (
                <span className="skill-pill" key={i}>
                  {sk}
                </span>
              ))}
            </div>
          ) : t === 'tech' ? (
            <div className="tech-skills-display">
              {resume.skills?.map((sk, i) => (
                <span className="tech-skill-pill" key={i}>
                  {sk}
                </span>
              ))}
            </div>
          ) : (
            <p className="ats-skills-line">{resume.skills?.join('  •  ')}</p>
          )}
        </section>
      )}

      {/* WORK EXPERIENCE */}
      {(resume.experience || []).length > 0 && (
        <section className="resume-section section-experience">
          <h2>Work Experience</h2>
          {resume.experience?.map((exp, i) => (
            <div key={i} className="resume-item" style={{ marginBottom: 12 }}>
              <div
                className="item-header"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}
              >
                <strong className="item-title">{exp.role || 'Position Title'}</strong>
                <span className="item-date">{exp.dates}</span>
              </div>
              <div
                className="item-sub"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}
              >
                <span className="item-company">{exp.company}</span>
                <span className="item-location">{exp.location}</span>
              </div>
              {exp.bullets && exp.bullets.length > 0 && (
                <ul>
                  {exp.bullets.filter(Boolean).map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {/* EDUCATION */}
      {(resume.education || []).length > 0 && (
        <section className="resume-section section-education">
          <h2>Education</h2>
          {resume.education?.map((edItem, i) => {
            const ed = normalizeEducation(edItem);
            return (
              <div key={i} className="resume-item" style={{ marginBottom: 8 }}>
                <div
                  className="item-header"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}
                >
                  <strong className="item-title">{ed.degree || 'Degree Program'}</strong>
                  <span className="item-date">{ed.dates}</span>
                </div>
                <div
                  className="item-sub"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}
                >
                  <span className="item-company">{ed.school}</span>
                  <span className="item-location">{ed.location}</span>
                </div>
                {ed.details && <p className="item-details" style={{ margin: '2px 0 0', color: '#4b5563', fontSize: 9 }}>{ed.details}</p>}
              </div>
            );
          })}
        </section>
      )}

      {/* NOTABLE PROJECTS */}
      {(resume.projects || []).length > 0 && (
        <section className="resume-section section-projects">
          <h2>Notable Projects</h2>
          {resume.projects?.map((prItem, i) => {
            const pr = normalizeProject(prItem);
            return (
              <div key={i} className="resume-item" style={{ marginBottom: 8 }}>
                <div
                  className="item-header"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}
                >
                  <strong className="item-title">
                    {pr.name}
                    {pr.role ? ` — ${pr.role}` : ''}
                  </strong>
                  <span className="item-date">{pr.dates}</span>
                </div>
                {pr.link && (
                  <div className="item-link" style={{ fontSize: 8.5, color: '#4f46e5', margin: '1px 0' }}>{pr.link}</div>
                )}
                {pr.description && <p className="item-desc" style={{ margin: '2px 0', fontSize: 9 }}>{pr.description}</p>}
                {pr.bullets && pr.bullets.length > 0 && (
                  <ul>
                    {pr.bullets.filter(Boolean).map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      )}
    </article>
  );
}
