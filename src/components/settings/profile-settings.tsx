"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Checkbox, Input, Select, Tag } from "antd";
import { toast } from "sonner";
import { ProfileSettingsSkeleton, Spinner } from "@/components/ui/loaders";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/config/domain";
import { api } from "@/lib/api/client";
import {
  emptyProfileForm,
  exportProfileJson,
  formatSalarySummary,
  importProfileJson,
  inrToLpaString,
  lpaToInrString,
  splitName,
  type ProfileFormState,
} from "@/lib/profile/json-io";
import { labelize } from "@/lib/utils/format";

interface PreferenceForm {
  jobTitles: string;
  preferredLocations: string;
  workModes: string[];
  employmentTypes: string[];
  experienceMin: string;
  experienceMax: string;
  matchThreshold: string;
  automationEnabled: boolean;
  autoFill: boolean;
  headless: boolean;
}

interface ResumeSummary {
  id: string;
  label: string;
  isMaster: boolean;
  file?: { fileName?: string; size?: number };
}

function day(value?: string): string {
  return value ? value.slice(0, 10) : "";
}

function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export function ProfileSettings() {
  const [profile, setProfile] = useState<ProfileFormState | null>(null);
  const [preference, setPreference] = useState<PreferenceForm | null>(null);
  const [masterResume, setMasterResume] = useState<ResumeSummary | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  async function loadAll() {
    const [data, resumes] = await Promise.all([
      api<{
        profile: Record<string, unknown> | null;
        preference: {
          jobTitles?: string[];
          preferredLocations?: string[];
          workModes?: string[];
          employmentTypes?: string[];
          experienceMin?: number;
          experienceMax?: number;
          matchThreshold?: number;
          browserAutomation?: { enabled?: boolean; autoFill?: boolean; headless?: boolean };
        } | null;
      }>("/api/profile"),
      api<ResumeSummary[]>("/api/resumes").catch(() => [] as ResumeSummary[]),
    ]);

    const source = data.profile as Record<string, unknown> | null;
    if (source) {
      const imported = importProfileJson(source);
      setProfile({
        ...imported,
        workExperience: imported.workExperience.map((item) => ({
          ...item,
          startDate: day(item.startDate),
          endDate: day(item.endDate),
        })),
      });
    } else {
      setProfile(emptyProfileForm());
    }

    const prefs = data.preference;
    setPreference({
      jobTitles: prefs?.jobTitles?.join(", ") ?? "",
      preferredLocations: prefs?.preferredLocations?.join(", ") ?? "",
      workModes: prefs?.workModes ?? [],
      employmentTypes: prefs?.employmentTypes ?? [],
      experienceMin: prefs?.experienceMin?.toString() ?? "",
      experienceMax: prefs?.experienceMax?.toString() ?? "",
      matchThreshold: String(prefs?.matchThreshold ?? 70),
      automationEnabled: Boolean(prefs?.browserAutomation?.enabled),
      autoFill: Boolean(prefs?.browserAutomation?.autoFill),
      headless: prefs?.browserAutomation?.headless !== false,
    });

    setMasterResume(resumes.find((r) => r.isMaster) ?? resumes[0] ?? null);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadAll().catch((error: Error) => toast.error(error.message));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!profile || !preference) return <ProfileSettingsSkeleton />;

  function updateNamePart(key: "firstName" | "lastName", value: string) {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      const combined = [next.firstName, next.lastName].filter(Boolean).join(" ").trim();
      if (combined) next.name = combined;
      return next;
    });
  }

  async function saveProfile(override?: ProfileFormState) {
    const target = override ?? profile;
    if (!target) return;
    setSavingProfile(true);
    try {
      const combined = [target.firstName, target.lastName].filter(Boolean).join(" ").trim();
      const payload = {
        ...target,
        name: combined || target.name,
      };
      await api("/api/profile", { method: "PUT", body: JSON.stringify(payload) });
      toast.success("Profile saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePreferences(nextPref?: PreferenceForm) {
    const target = nextPref ?? preference;
    if (!target) return;
    setSavingPrefs(true);
    try {
      await api("/api/preferences", { method: "PUT", body: JSON.stringify(target) });
      toast.success("Preferences saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function uploadResumeFile(file: File) {
    setUploadingResume(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("master", "true");
      const response = await fetch("/api/resumes", { method: "POST", body });
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(payload.message || "Resume upload failed.");
      toast.success("Master resume uploaded.");
      const resumes = await api<ResumeSummary[]>("/api/resumes").catch(() => [] as ResumeSummary[]);
      setMasterResume(resumes.find((r) => r.isMaster) ?? resumes[0] ?? null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploadingResume(false);
    }
  }

  function handleExportJson() {
    if (!profile) return;
    const blob = new Blob([JSON.stringify(exportProfileJson(profile), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jobpilot-profile.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Profile JSON exported.");
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const next = importProfileJson(parsed);
      if (!next.firstName && next.name) {
        const parts = splitName(next.name);
        next.firstName = parts.firstName;
        next.lastName = parts.lastName;
      }
      setProfile(next);
      toast.success("Profile JSON loaded. Click Save profile to persist.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read JSON file.");
    }
  }

  async function handleClearProfile() {
    if (!window.confirm("Clear all saved profile details?")) return;
    try {
      await api("/api/profile", { method: "DELETE" });
      setProfile(emptyProfileForm());
      toast.success("Profile cleared.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not clear profile.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">How extension autofill runs</h2>
        <div className="mt-3">
          <Checkbox
            checked={preference.autoFill}
            onChange={(event) => {
              const next = { ...preference, autoFill: event.target.checked };
              setPreference(next);
            }}
          >
            Fill matching application pages automatically. The toolbar button can still fill any page.
          </Checkbox>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">
          The Chrome extension tries to attach your saved master resume automatically. If a site blocks script attachment, choose the file on the form yourself. City and school boxes that expect a suggestion may still need one click.
        </p>
        <div className="mt-3">
          <Button size="small" loading={savingPrefs} onClick={() => void savePreferences()}>
            Save autofill setting
          </Button>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Resume</h2>
          <Link href="/resumes" className="text-xs font-medium text-accent hover:underline">
            Manage all resumes
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={uploadingResume}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadResumeFile(file);
              event.target.value = "";
            }}
          />
          {uploadingResume ? (
            <Spinner size="sm" label="Uploading & extracting resume…" />
          ) : masterResume ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Tag color="green">Master: {masterResume.file?.fileName || masterResume.label}</Tag>
              <a className="text-accent hover:underline" href={`/api/resumes/${masterResume.id}/file`}>
                Download
              </a>
            </div>
          ) : (
            <p className="text-xs text-muted">PDF or DOCX, up to 8 MB.</p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Contact</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="First name">
            <Input
              placeholder="First name"
              value={profile.firstName}
              onChange={(event) => updateNamePart("firstName", event.target.value)}
            />
          </Field>
          <Field label="Last name">
            <Input
              placeholder="Last name"
              value={profile.lastName}
              onChange={(event) => updateNamePart("lastName", event.target.value)}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              placeholder="you@email.com"
              value={profile.email}
              onChange={(event) => setProfile({ ...profile, email: event.target.value })}
            />
          </Field>
          <Field label="Phone">
            <Input
              type="tel"
              placeholder="+91 98765 43210"
              value={profile.phone}
              onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
            />
          </Field>
          <Field label="Father’s name">
            <Input
              value={profile.fatherName}
              onChange={(event) => setProfile({ ...profile, fatherName: event.target.value })}
            />
          </Field>
          <Field label="Mother’s name">
            <Input
              value={profile.motherName}
              onChange={(event) => setProfile({ ...profile, motherName: event.target.value })}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Links</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="LinkedIn">
            <Input
              type="url"
              placeholder="https://www.linkedin.com/in/…"
              value={profile.linkedinUrl}
              onChange={(event) => setProfile({ ...profile, linkedinUrl: event.target.value })}
            />
          </Field>
          <Field label="GitHub">
            <Input
              type="url"
              placeholder="https://github.com/…"
              value={profile.githubUrl}
              onChange={(event) => setProfile({ ...profile, githubUrl: event.target.value })}
            />
          </Field>
          <Field label="Portfolio">
            <Input
              type="url"
              placeholder="https://…"
              value={profile.portfolioUrl}
              onChange={(event) => setProfile({ ...profile, portfolioUrl: event.target.value })}
            />
          </Field>
          <Field label="Website">
            <Input
              type="url"
              placeholder="https://…"
              value={profile.websiteUrl}
              onChange={(event) => setProfile({ ...profile, websiteUrl: event.target.value })}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Address</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Street address" className="md:col-span-2">
            <Input
              value={profile.addressLine1}
              onChange={(event) => setProfile({ ...profile, addressLine1: event.target.value })}
            />
          </Field>
          <Field label="Apartment, suite" className="md:col-span-2">
            <Input
              value={profile.addressLine2}
              onChange={(event) => setProfile({ ...profile, addressLine2: event.target.value })}
            />
          </Field>
          <Field label="City">
            <Input
              value={profile.city}
              onChange={(event) => setProfile({ ...profile, city: event.target.value })}
            />
          </Field>
          <Field label="State or province">
            <Input
              placeholder="Karnataka or KA"
              value={profile.state}
              onChange={(event) => setProfile({ ...profile, state: event.target.value })}
            />
          </Field>
          <Field label="Postal code">
            <Input
              value={profile.postalCode}
              onChange={(event) => setProfile({ ...profile, postalCode: event.target.value })}
            />
          </Field>
          <Field label="Country">
            <Input
              placeholder="India or United States"
              value={profile.country}
              onChange={(event) => setProfile({ ...profile, country: event.target.value })}
            />
          </Field>
          <Field label="Current location / place">
            <Input
              placeholder="Bengaluru"
              value={profile.currentLocation}
              onChange={(event) => setProfile({ ...profile, currentLocation: event.target.value })}
            />
          </Field>
          <Field label="Preferred location">
            <Input
              placeholder="Bengaluru, Hyderabad"
              value={profile.preferredLocations}
              onChange={(event) => setProfile({ ...profile, preferredLocations: event.target.value })}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Work</h2>
            <p className="mt-1 text-xs text-muted">
              Put the most recent role first. Autofill uses that order when a form has more than one experience block.
            </p>
          </div>
          <Button
            size="small"
            onClick={() => setProfile({
              ...profile,
              workExperience: [
                ...profile.workExperience,
                { company: "", title: "", startDate: "", endDate: "", current: false, summary: "" },
              ],
            })}
          >
            Add role
          </Button>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {profile.workExperience.length === 0 ? (
            <p className="text-xs text-muted">No roles added yet.</p>
          ) : null}
          {profile.workExperience.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
              <Field label="Company">
                <Input
                  value={item.company}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, company: event.target.value };
                    setProfile({ ...profile, workExperience });
                  }}
                />
              </Field>
              <Field label="Title">
                <Input
                  value={item.title}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, title: event.target.value };
                    setProfile({ ...profile, workExperience });
                  }}
                />
              </Field>
              <Field label="Start date">
                <Input
                  type="date"
                  value={item.startDate}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, startDate: event.target.value };
                    setProfile({ ...profile, workExperience });
                  }}
                />
              </Field>
              <Field label="End date">
                <Input
                  type="date"
                  disabled={item.current}
                  value={item.current ? "" : item.endDate}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, endDate: event.target.value };
                    setProfile({ ...profile, workExperience });
                  }}
                />
              </Field>
              <div className="flex items-center justify-between md:col-span-2">
                <Checkbox
                  checked={item.current}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, current: event.target.checked };
                    setProfile({ ...profile, workExperience });
                  }}
                >
                  Currently working here
                </Checkbox>
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    const workExperience = profile.workExperience.filter((_, idx) => idx !== index);
                    setProfile({ ...profile, workExperience });
                  }}
                >
                  Remove
                </Button>
              </div>
              <Field label="Summary" className="md:col-span-2">
                <Input.TextArea
                  rows={3}
                  value={item.summary}
                  onChange={(event) => {
                    const workExperience = [...profile.workExperience];
                    workExperience[index] = { ...item, summary: event.target.value };
                    setProfile({ ...profile, workExperience });
                  }}
                />
              </Field>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Education</h2>
          <Button
            size="small"
            onClick={() => setProfile({
              ...profile,
              education: [
                ...profile.education,
                { institution: "", degree: "", field: "", startYear: "", endYear: "" },
              ],
            })}
          >
            Add school
          </Button>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {profile.education.length === 0 ? (
            <p className="text-xs text-muted">No schools added yet.</p>
          ) : null}
          {profile.education.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-2">
              <Field label="School / Institution">
                <Input
                  value={item.institution}
                  onChange={(event) => {
                    const education = [...profile.education];
                    education[index] = { ...item, institution: event.target.value };
                    setProfile({ ...profile, education });
                  }}
                />
              </Field>
              <Field label="Degree">
                <Input
                  placeholder="B.Tech"
                  value={item.degree}
                  onChange={(event) => {
                    const education = [...profile.education];
                    education[index] = { ...item, degree: event.target.value };
                    setProfile({ ...profile, education });
                  }}
                />
              </Field>
              <Field label="Field of study" className="md:col-span-2">
                <Input
                  placeholder="Computer Science"
                  value={item.field}
                  onChange={(event) => {
                    const education = [...profile.education];
                    education[index] = { ...item, field: event.target.value };
                    setProfile({ ...profile, education });
                  }}
                />
              </Field>
              <Field label="Start year">
                <Input
                  inputMode="numeric"
                  placeholder="2018"
                  value={item.startYear}
                  onChange={(event) => {
                    const education = [...profile.education];
                    education[index] = { ...item, startYear: event.target.value };
                    setProfile({ ...profile, education });
                  }}
                />
              </Field>
              <Field label="End year">
                <Input
                  inputMode="numeric"
                  placeholder="2022"
                  value={item.endYear}
                  onChange={(event) => {
                    const education = [...profile.education];
                    education[index] = { ...item, endYear: event.target.value };
                    setProfile({ ...profile, education });
                  }}
                />
              </Field>
              <div className="flex justify-end md:col-span-2">
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    const education = profile.education.filter((_, idx) => idx !== index);
                    setProfile({ ...profile, education });
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Answers employers ask</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Authorized to work where you’re applying?">
            <Select
              value={profile.workAuthorization}
              onChange={(workAuthorization) => setProfile({ ...profile, workAuthorization })}
              options={[
                { value: "", label: "Leave blank" },
                { value: "Yes", label: "Yes" },
                { value: "No", label: "No" },
              ]}
            />
          </Field>
          <Field label="Need visa sponsorship?">
            <Select
              value={profile.needsSponsorship}
              onChange={(needsSponsorship) => setProfile({ ...profile, needsSponsorship })}
              options={[
                { value: "", label: "Leave blank" },
                { value: "Yes", label: "Yes" },
                { value: "No", label: "No" },
              ]}
            />
          </Field>
          <Field label="Willing to relocate?">
            <Select
              value={profile.willingToRelocate}
              onChange={(willingToRelocate) => setProfile({ ...profile, willingToRelocate })}
              options={[
                { value: "", label: "Leave blank" },
                { value: "Yes", label: "Yes" },
                { value: "No", label: "No" },
              ]}
            />
          </Field>
          <Field label="Years of experience">
            <Input
              inputMode="decimal"
              value={profile.yearsOfExperience}
              onChange={(event) => setProfile({ ...profile, yearsOfExperience: event.target.value })}
            />
          </Field>
          <Field label="Current fixed, ₹ / year">
            <Input
              inputMode="decimal"
              placeholder="1000000"
              value={profile.currentFixedInr}
              onChange={(event) => {
                const currentFixedInr = event.target.value;
                setProfile({
                  ...profile,
                  currentFixedInr,
                  currentFixedLpa: inrToLpaString(currentFixedInr),
                });
              }}
            />
          </Field>
          <Field label="Current fixed, LPA">
            <Input
              inputMode="decimal"
              placeholder="10"
              value={profile.currentFixedLpa}
              onChange={(event) => {
                const currentFixedLpa = event.target.value;
                setProfile({
                  ...profile,
                  currentFixedLpa,
                  currentFixedInr: lpaToInrString(currentFixedLpa),
                });
              }}
            />
          </Field>
          <Field label="Current variable, ₹ / year">
            <Input
              inputMode="decimal"
              placeholder="200000"
              value={profile.currentVariableInr}
              onChange={(event) => {
                const currentVariableInr = event.target.value;
                setProfile({
                  ...profile,
                  currentVariableInr,
                  currentVariableLpa: inrToLpaString(currentVariableInr),
                });
              }}
            />
          </Field>
          <Field label="Current variable, LPA">
            <Input
              inputMode="decimal"
              placeholder="2"
              value={profile.currentVariableLpa}
              onChange={(event) => {
                const currentVariableLpa = event.target.value;
                setProfile({
                  ...profile,
                  currentVariableLpa,
                  currentVariableInr: lpaToInrString(currentVariableLpa),
                });
              }}
            />
          </Field>
          <p className="text-xs text-muted md:col-span-2">{formatSalarySummary(profile)}</p>
          <Field label="Expected salary, LPA">
            <Input
              inputMode="decimal"
              placeholder="15"
              value={profile.expectedLpa}
              onChange={(event) => setProfile({ ...profile, expectedLpa: event.target.value })}
            />
          </Field>
          <div className="flex items-end pb-1">
            <p className="text-xs text-muted">Lakhs per annum. 12 LPA is ₹ 12,00,000 a year.</p>
          </div>
          <Field label="Notice period">
            <Input
              placeholder="2 weeks"
              value={profile.noticePeriod}
              onChange={(event) => setProfile({ ...profile, noticePeriod: event.target.value })}
            />
          </Field>
          <Field label="Available to start">
            <Input
              type="date"
              value={profile.availableStart}
              onChange={(event) => setProfile({ ...profile, availableStart: event.target.value })}
            />
          </Field>
          <Field label="Specialization">
            <Input
              placeholder="Frontend Engineering"
              value={profile.specialization}
              onChange={(event) => setProfile({ ...profile, specialization: event.target.value })}
            />
          </Field>
          <Field label="Skills (comma separated)">
            <Input
              placeholder="React, TypeScript, Next.js"
              value={profile.skills}
              onChange={(event) => setProfile({ ...profile, skills: event.target.value })}
            />
          </Field>
          <Field label="Summary" className="md:col-span-2">
            <Input.TextArea
              rows={4}
              value={profile.summary}
              onChange={(event) => setProfile({ ...profile, summary: event.target.value })}
            />
          </Field>
          <Field label="Default cover letter" className="md:col-span-2">
            <Input.TextArea
              rows={5}
              value={profile.defaultCoverLetter}
              onChange={(event) => setProfile({ ...profile, defaultCoverLetter: event.target.value })}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Optional details</h2>
        <p className="mt-1 text-xs text-muted">Leave these blank and they stay blank on the form.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Middle name">
            <Input
              value={profile.middleName}
              onChange={(event) => setProfile({ ...profile, middleName: event.target.value })}
            />
          </Field>
          <Field label="Preferred name">
            <Input
              value={profile.preferredName}
              onChange={(event) => setProfile({ ...profile, preferredName: event.target.value })}
            />
          </Field>
          <Field label="Date of birth">
            <Input
              type="date"
              value={profile.dateOfBirth}
              onChange={(event) => setProfile({ ...profile, dateOfBirth: event.target.value })}
            />
          </Field>
          <Field label="Pronouns">
            <Input
              value={profile.pronouns}
              onChange={(event) => setProfile({ ...profile, pronouns: event.target.value })}
            />
          </Field>
          <Field label="Gender">
            <Input
              value={profile.gender}
              onChange={(event) => setProfile({ ...profile, gender: event.target.value })}
            />
          </Field>
          <Field label="Headline">
            <Input
              value={profile.headline}
              onChange={(event) => setProfile({ ...profile, headline: event.target.value })}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Custom answers</h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Type the question the way the form asks it, then your answer. Both are saved. Autofill uses the answer only when that question is on the page. Voluntary self-identification and government ID numbers stay blank unless you add them.
            </p>
          </div>
          <Button
            size="small"
            onClick={() => setProfile({
              ...profile,
              customAnswers: [...profile.customAnswers, { question: "", answer: "" }],
            })}
          >
            Add answer
          </Button>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {profile.customAnswers.length === 0 ? (
            <p className="text-xs text-muted">No custom answers added yet.</p>
          ) : null}
          {profile.customAnswers.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-border p-3">
              <Field label="Question">
                <Input
                  placeholder="How did you hear about us?"
                  value={item.question}
                  onChange={(event) => {
                    const customAnswers = [...profile.customAnswers];
                    customAnswers[index] = { ...item, question: event.target.value };
                    setProfile({ ...profile, customAnswers });
                  }}
                />
              </Field>
              <Field label="Answer">
                <Input.TextArea
                  rows={2}
                  value={item.answer}
                  onChange={(event) => {
                    const customAnswers = [...profile.customAnswers];
                    customAnswers[index] = { ...item, answer: event.target.value };
                    setProfile({ ...profile, customAnswers });
                  }}
                />
              </Field>
              <div className="flex justify-end">
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    const customAnswers = profile.customAnswers.filter((_, idx) => idx !== index);
                    setProfile({ ...profile, customAnswers });
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Backup & save</h2>
        <p className="mt-1 text-xs text-muted">
          Export a JSON backup you can move to another browser or import from a JobFill JSON file.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleExportJson}>Export JSON</Button>
            <Button onClick={() => importInputRef.current?.click()}>Import JSON</Button>
            <Button danger onClick={() => void handleClearProfile()}>Clear profile</Button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleImportFile(file);
                event.target.value = "";
              }}
            />
          </div>
          <Button type="primary" loading={savingProfile} onClick={() => void saveProfile()}>
            Save profile
          </Button>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="font-semibold">Search preferences</h2>
        <p className="mt-1 text-sm text-muted">
          Job sync uses these titles and the match threshold. A role is saved automatically when its score reaches the threshold. Set the status to Applied after you send it.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Target titles">
            <Input
              placeholder="Target titles"
              value={preference.jobTitles}
              onChange={(event) => setPreference({ ...preference, jobTitles: event.target.value })}
            />
          </Field>
          <Field label="Preferred locations">
            <Input
              placeholder="Preferred locations"
              value={preference.preferredLocations}
              onChange={(event) => setPreference({ ...preference, preferredLocations: event.target.value })}
            />
          </Field>
          <Field label="Work modes">
            <Select
              mode="multiple"
              placeholder="Work modes"
              value={preference.workModes}
              onChange={(workModes) => setPreference({ ...preference, workModes })}
              options={WORK_MODES.map((value) => ({ value, label: labelize(value) }))}
            />
          </Field>
          <Field label="Employment types">
            <Select
              mode="multiple"
              placeholder="Employment types"
              value={preference.employmentTypes}
              onChange={(employmentTypes) => setPreference({ ...preference, employmentTypes })}
              options={EMPLOYMENT_TYPES.map((value) => ({ value, label: labelize(value) }))}
            />
          </Field>
          <Field label="Minimum experience">
            <Input
              placeholder="Minimum experience"
              value={preference.experienceMin}
              onChange={(event) => setPreference({ ...preference, experienceMin: event.target.value })}
            />
          </Field>
          <Field label="Match threshold">
            <Input
              placeholder="Match threshold"
              value={preference.matchThreshold}
              onChange={(event) => setPreference({ ...preference, matchThreshold: event.target.value })}
            />
          </Field>
        </div>
        <Button className="mt-4" type="primary" loading={savingPrefs} onClick={() => void savePreferences()}>
          Save preferences
        </Button>
      </section>
    </div>
  );
}
