import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Progress } from "@/components/ui/Progress";
import type {
  EducationItem,
  ExperienceItem,
  Profile,
  ProjectItem,
  SkillItem,
} from "@/types";

const INDUSTRY_OPTIONS = [
  "Generative AI",
  "Artificial Intelligence",
  "SaaS",
  "FinTech",
  "EdTech",
  "HealthTech",
  "Developer Tools",
  "Enterprise Software",
  "Robotics",
  "DeepTech",
];

const LOCATION_OPTIONS = [
  "Bengaluru",
  "Mumbai",
  "Delhi NCR",
  "Gurugram",
  "Noida",
  "Chennai",
  "Hyderabad",
  "Remote",
];

export function ProfilePage({
  onProfileSaved,
}: {
  onProfileSaved: (completion: number) => void;
}) {
  const { showToast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [extractionInfo, setExtractionInfo] = useState<{
    method: string;
    preview: string;
  } | null>(null);

  const [newSkill, setNewSkill] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newInterest, setNewInterest] = useState("");
  const [newAchievement, setNewAchievement] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getProfile();
        setProfile(data);
        onProfileSaved(data.completion_score);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to load profile", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showToast("Please select a PDF (.pdf) resume file.", "error");
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadResume(file);
      setProfile(res.profile);
      onProfileSaved(res.profile.completion_score);
      setExtractionInfo({
        method: res.extraction_method,
        preview: res.raw_text_preview,
      });
      showToast(
        `Extracted facts from ${res.filename} (${res.extraction_method}). Review and save anytime.`,
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Resume upload failed", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        full_name: profile.full_name,
        email: profile.email,
        phone: profile.phone,
        headline: profile.headline,
        bio: profile.bio,
        career_interests: profile.career_interests,
        preferred_industries: profile.preferred_industries,
        preferred_locations: profile.preferred_locations,
        target_roles: profile.target_roles,
        achievements: profile.achievements,
        education_items: profile.education_items,
        experience_items: profile.experience_items,
        skill_items: profile.skill_items,
        project_items: profile.project_items,
      });
      setProfile(updated);
      onProfileSaved(updated.completion_score);
      showToast("Profile saved and founder matches recalculated.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save profile", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !profile) {
    return <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />;
  }

  const toggleChip = (
    field: "preferred_industries" | "preferred_locations",
    val: string
  ) => {
    const cur = profile[field];
    const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
    setProfile({ ...profile, [field]: next });
  };

  const addSkill = () => {
    const clean = newSkill.trim();
    if (!clean) return;
    if (profile.skill_items.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      setNewSkill("");
      return;
    }
    const item: SkillItem = { name: clean, category: "Technical", proficiency: "Proficient" };
    setProfile({ ...profile, skill_items: [...profile.skill_items, item] });
    setNewSkill("");
  };

  const addEducation = () => {
    const item: EducationItem = {
      institution: "",
      degree: "",
      field_of_study: "",
      start_year: "",
      end_year: "",
      gpa_or_grade: "",
    };
    setProfile({ ...profile, education_items: [...profile.education_items, item] });
  };

  const addExperience = () => {
    const item: ExperienceItem = {
      company: "",
      role: "",
      experience_type: "Internship",
      duration: "",
      description: "",
    };
    setProfile({ ...profile, experience_items: [...profile.experience_items, item] });
  };

  const addProject = () => {
    const item: ProjectItem = {
      title: "",
      description: "",
      technologies: [],
      link: "",
    };
    setProfile({ ...profile, project_items: [...profile.project_items, item] });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            My Profile &amp; Resume Intelligence
          </h1>
          <p className="text-sm text-slate-500">
            Upload your PDF resume or edit structured facts below. Only verified profile facts are used to personalize outreach.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} size="lg">
          {saving ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Profile &amp; Update Matches
        </Button>
      </div>

      {/* Completion + Resume Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Profile Completion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end justify-between">
              <span className="font-display text-3xl font-bold text-blue-600">
                {profile.completion_score}%
              </span>
              <Badge variant={profile.completion_score >= 80 ? "emerald" : "amber"}>
                {profile.completion_score >= 80 ? "Ready for Outreach" : "Add More Details"}
              </Badge>
            </div>
            <Progress value={profile.completion_score} />
            <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className={`h-3.5 w-3.5 ${profile.education_items.length ? "text-emerald-600" : "text-slate-300"}`} />
                Education ({profile.education_items.length})
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className={`h-3.5 w-3.5 ${profile.skill_items.length >= 3 ? "text-emerald-600" : "text-slate-300"}`} />
                Technical Skills ({profile.skill_items.length})
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className={`h-3.5 w-3.5 ${profile.project_items.length ? "text-emerald-600" : "text-slate-300"}`} />
                Projects ({profile.project_items.length})
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className={`h-3.5 w-3.5 ${profile.experience_items.length ? "text-emerald-600" : "text-slate-300"}`} />
                Experience / Internships ({profile.experience_items.length})
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>PDF Resume Upload &amp; Extraction</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50/30">
              <Upload className="h-7 w-7 text-blue-600" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {uploading ? "Extracting text & structured facts..." : "Click to upload your PDF resume (max 5 MB)"}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Extracts education, internships, technical skills, projects, and achievements for your review.
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleResumeUpload}
                disabled={uploading}
              />
            </label>

            {profile.resume_filename && (
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <FileText className="h-4 w-4 text-blue-600" />
                  Last uploaded: {profile.resume_filename}
                </span>
                {extractionInfo && (
                  <Badge variant="violet">{extractionInfo.method}</Badge>
                )}
              </div>
            )}

            {extractionInfo?.preview && (
              <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <summary className="cursor-pointer font-medium text-slate-700">
                  Preview extracted raw PDF text
                </summary>
                <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-slate-600">
                  {extractionInfo.preview}
                </pre>
              </details>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Personal Info */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Details &amp; Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Full Name</label>
              <input
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <input
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Phone (Optional)</label>
              <input
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="+91-..."
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Professional Headline</label>
              <input
                value={profile.headline}
                onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
                placeholder="e.g. Final-Year CS Student | AI & Backend Engineer"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Short Bio</label>
              <input
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Briefly describe what you build and what you're looking for"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">Preferred Startup Industries</label>
            <div className="flex flex-wrap gap-2">
              {INDUSTRY_OPTIONS.map((ind) => {
                const active = profile.preferred_industries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleChip("preferred_industries", ind)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {ind}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">Preferred Locations</label>
            <div className="flex flex-wrap gap-2">
              {LOCATION_OPTIONS.map((loc) => {
                const active = profile.preferred_locations.includes(loc);
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => toggleChip("preferred_locations", loc)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-violet-600 bg-violet-50 text-violet-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {loc}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Roles & Career Interests */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">Target Roles</label>
              <div className="flex gap-2">
                <input
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newRole.trim()) {
                      e.preventDefault();
                      setProfile({
                        ...profile,
                        target_roles: [...profile.target_roles, newRole.trim()],
                      });
                      setNewRole("");
                    }
                  }}
                  placeholder="Add target role (e.g. Founding Engineer)"
                  className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (!newRole.trim()) return;
                    setProfile({
                      ...profile,
                      target_roles: [...profile.target_roles, newRole.trim()],
                    });
                    setNewRole("");
                  }}
                >
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.target_roles.map((r, i) => (
                  <Badge key={i} variant="blue">
                    {r}
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          target_roles: profile.target_roles.filter((_, idx) => idx !== i),
                        })
                      }
                      className="ml-1 hover:text-red-600"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">Career Interests</label>
              <div className="flex gap-2">
                <input
                  value={newInterest}
                  onChange={(e) => setNewInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newInterest.trim()) {
                      e.preventDefault();
                      setProfile({
                        ...profile,
                        career_interests: [...profile.career_interests, newInterest.trim()],
                      });
                      setNewInterest("");
                    }
                  }}
                  placeholder="Add interest (e.g. LLM Agents)"
                  className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (!newInterest.trim()) return;
                    setProfile({
                      ...profile,
                      career_interests: [...profile.career_interests, newInterest.trim()],
                    });
                    setNewInterest("");
                  }}
                >
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.career_interests.map((c, i) => (
                  <Badge key={i} variant="violet">
                    {c}
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          career_interests: profile.career_interests.filter((_, idx) => idx !== i),
                        })
                      }
                      className="ml-1 hover:text-red-600"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader>
          <CardTitle>Technical Skills</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2 max-w-md">
            <input
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add skill (e.g. Python, React, PyTorch)"
              className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
            />
            <Button type="button" variant="secondary" onClick={addSkill}>
              <Plus className="h-4 w-4" />
              Add Skill
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile.skill_items.map((sk, idx) => (
              <Badge key={idx} variant="slate" className="py-1 px-3 text-xs">
                {sk.name}
                <button
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      skill_items: profile.skill_items.filter((_, i) => i !== idx),
                    })
                  }
                  className="ml-1.5 text-slate-400 hover:text-red-600"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Education */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Education</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addEducation}>
            <Plus className="h-4 w-4" />
            Add Education
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {profile.education_items.length === 0 && (
            <p className="text-sm text-slate-500">No education entries added yet.</p>
          )}
          {profile.education_items.map((ed, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-6"
            >
              <input
                placeholder="Institution"
                value={ed.institution}
                onChange={(e) => {
                  const next = [...profile.education_items];
                  next[idx] = { ...ed, institution: e.target.value };
                  setProfile({ ...profile, education_items: next });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm sm:col-span-2"
              />
              <input
                placeholder="Degree (e.g. B.Tech)"
                value={ed.degree}
                onChange={(e) => {
                  const next = [...profile.education_items];
                  next[idx] = { ...ed, degree: e.target.value };
                  setProfile({ ...profile, education_items: next });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              />
              <input
                placeholder="Field of Study"
                value={ed.field_of_study}
                onChange={(e) => {
                  const next = [...profile.education_items];
                  next[idx] = { ...ed, field_of_study: e.target.value };
                  setProfile({ ...profile, education_items: next });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              />
              <input
                placeholder="Years (e.g. 2022-2026)"
                value={ed.end_year ? `${ed.start_year}-${ed.end_year}` : ed.start_year}
                onChange={(e) => {
                  const parts = e.target.value.split("-");
                  const next = [...profile.education_items];
                  next[idx] = {
                    ...ed,
                    start_year: (parts[0] || "").trim(),
                    end_year: (parts[1] || "").trim(),
                  };
                  setProfile({ ...profile, education_items: next });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              />
              <div className="flex items-center justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      education_items: profile.education_items.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Experience & Internships */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Experience &amp; Internships</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addExperience}>
            <Plus className="h-4 w-4" />
            Add Experience
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {profile.experience_items.length === 0 && (
            <p className="text-sm text-slate-500">No internships or work experience added yet.</p>
          )}
          {profile.experience_items.map((exp, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input
                  placeholder="Company"
                  value={exp.company}
                  onChange={(e) => {
                    const next = [...profile.experience_items];
                    next[idx] = { ...exp, company: e.target.value };
                    setProfile({ ...profile, experience_items: next });
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                />
                <input
                  placeholder="Role"
                  value={exp.role}
                  onChange={(e) => {
                    const next = [...profile.experience_items];
                    next[idx] = { ...exp, role: e.target.value };
                    setProfile({ ...profile, experience_items: next });
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                />
                <select
                  value={exp.experience_type}
                  onChange={(e) => {
                    const next = [...profile.experience_items];
                    next[idx] = { ...exp, experience_type: e.target.value };
                    setProfile({ ...profile, experience_items: next });
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Internship">Internship</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Research">Research</option>
                </select>
                <div className="flex gap-2">
                  <input
                    placeholder="Duration"
                    value={exp.duration}
                    onChange={(e) => {
                      const next = [...profile.experience_items];
                      next[idx] = { ...exp, duration: e.target.value };
                      setProfile({ ...profile, experience_items: next });
                    }}
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        experience_items: profile.experience_items.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Key contributions and technologies used..."
                value={exp.description}
                onChange={(e) => {
                  const next = [...profile.experience_items];
                  next[idx] = { ...exp, description: e.target.value };
                  setProfile({ ...profile, experience_items: next });
                }}
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Projects & Achievements */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Projects</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={addProject}>
              <Plus className="h-4 w-4" />
              Add Project
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {profile.project_items.length === 0 && (
              <p className="text-sm text-slate-500">Add projects to showcase hands-on proof of work.</p>
            )}
            {profile.project_items.map((proj, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div className="flex gap-2">
                  <input
                    placeholder="Project Title"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...profile.project_items];
                      next[idx] = { ...proj, title: e.target.value };
                      setProfile({ ...profile, project_items: next });
                    }}
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        project_items: profile.project_items.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
                <textarea
                  rows={2}
                  placeholder="What did you build and what problem did it solve?"
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...profile.project_items];
                    next[idx] = { ...proj, description: e.target.value };
                    setProfile({ ...profile, project_items: next });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"
                />
                <input
                  placeholder="Technologies (comma-separated, e.g. Python, FastAPI, React)"
                  value={proj.technologies.join(", ")}
                  onChange={(e) => {
                    const next = [...profile.project_items];
                    next[idx] = {
                      ...proj,
                      technologies: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    };
                    setProfile({ ...profile, project_items: next });
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Achievements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <input
                value={newAchievement}
                onChange={(e) => setNewAchievement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newAchievement.trim()) {
                    e.preventDefault();
                    setProfile({
                      ...profile,
                      achievements: [...profile.achievements, newAchievement.trim()],
                    });
                    setNewAchievement("");
                  }
                }}
                placeholder="Hackathon win, open-source PR, publication..."
                className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (!newAchievement.trim()) return;
                  setProfile({
                    ...profile,
                    achievements: [...profile.achievements, newAchievement.trim()],
                  });
                  setNewAchievement("");
                }}
              >
                Add
              </Button>
            </div>
            <ul className="space-y-2">
              {profile.achievements.map((ach, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                >
                  <span>{ach}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        achievements: profile.achievements.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
