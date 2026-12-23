import mongoose, { Schema } from 'mongoose';

const ExperienceSchema = new Schema({
  company: { type: String, default: '', maxlength: 150 },
  role: { type: String, default: '', maxlength: 150 },
  dates: { type: String, default: '', maxlength: 100 },
  location: { type: String, default: '', maxlength: 120 },
  bullets: [{ type: String, maxlength: 1000 }]
}, { _id: false });

const ResumeSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  template: { type: String, enum: ['modern', 'minimal', 'ats', 'executive', 'tech'], default: 'ats' },
  profile: {
    fullName: { type: String, default: '', maxlength: 120 },
    headline: { type: String, default: '', maxlength: 160 },
    email: { type: String, default: '', maxlength: 254 },
    phone: { type: String, default: '', maxlength: 40 },
    location: { type: String, default: '', maxlength: 120 },
    linkedin: { type: String, default: '', maxlength: 300 },
    github: { type: String, default: '', maxlength: 300 },
    website: { type: String, default: '', maxlength: 300 }
  },
  summary: { type: String, default: '', maxlength: 3000 },
  skills: [{ type: String, maxlength: 100 }],
  education: [{ type: Schema.Types.Mixed }],
  experience: [ExperienceSchema],
  projects: [{ type: Schema.Types.Mixed }]
}, { timestamps: true });

export default mongoose.model('Resume', ResumeSchema);
