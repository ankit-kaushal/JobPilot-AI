import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/config/domain";
import { connectDB } from "@/lib/mongodb/connection";
import { Application } from "@/models/application";
import { FollowUp } from "@/models/follow-up";
import { Job } from "@/models/job";
import { generateCoverLetter } from "@/services/ai/cover-letter";
import { answerScreeningQuestions } from "@/services/ai/screening-answers";
import { buildJobDedupeKey } from "@/services/jobs/dedupe";
import { profileFacts } from "@/services/profile/profile";

const STATUSES = new Set<string>(APPLICATION_STATUSES);
const APPLIED_STAGES = new Set<string>(["applied", "assessment", "interview", "rejected", "offer", "withdrawn"]);
const COUNTS_AS_APPLIED = new Set<string>(["applied", "assessment", "interview", "rejected", "offer"]);

function refresh() {
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  revalidatePath("/jobs");
}

function serializeComments(comments: Array<{ _id?: Types.ObjectId; step: string; text: string; createdAt: Date }> = []) {
  return comments.map((item) => ({
    id: item._id ? String(item._id) : "",
    step: item.step,
    text: item.text,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : String(item.createdAt),
  }));
}

function serializeHistory(history: Array<{ status: string; at: Date; note?: string }> = []) {
  return history.map((item) => ({
    status: item.status,
    at: item.at instanceof Date ? item.at.toISOString() : String(item.at),
    note: item.note,
  }));
}

export async function listApplications(userId: Types.ObjectId) {
  await connectDB();
  const items = await Application.find({ user: userId }).sort({ updatedAt: -1 }).lean();
  return items.map((item) => ({
    ...item,
    id: String(item._id),
    job: String(item.job),
    comments: serializeComments(item.comments ?? []),
    history: serializeHistory(item.history ?? []),
  }));
}

export async function getApplication(userId: Types.ObjectId, id: string) {
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId })
    .select("+coverLetter +notes")
    .lean();
  if (!application) throw new Error("Application not found.");
  const followUps = await FollowUp.find({ user: userId, application: application._id })
    .sort({ dueAt: 1 })
    .lean();
  return {
    application: {
      ...application,
      id: String(application._id),
      comments: serializeComments(application.comments ?? []),
      history: serializeHistory(application.history ?? []),
    },
    followUps,
  };
}

export async function openApplication(userId: Types.ObjectId, jobId: string, resumeId?: string) {
  await connectDB();
  const job = await Job.findOne({ _id: jobId, user: userId });
  if (!job) throw new Error("Job not found.");
  const existing = await Application.findOne({ user: userId, job: job._id });
  if (existing) return existing;
  const application = await Application.create({
    user: userId,
    job: job._id,
    company: job.company,
    position: job.title,
    jobUrl: job.applicationUrl,
    resume: resumeId && Types.ObjectId.isValid(resumeId) ? resumeId : undefined,
    status: "saved",
    history: [{ status: "saved", at: new Date(), note: "Saved from the job" }],
  });
  refresh();
  return application;
}

export async function updateApplication(userId: Types.ObjectId, id: string, input: Record<string, unknown>) {
  await connectDB();
  const current = await Application.findOne({ _id: id, user: userId });
  if (!current) throw new Error("Application not found.");
  const nextStatus = input.status == null ? current.status : String(input.status);
  if (!STATUSES.has(nextStatus)) throw new Error("Unknown application status.");
  const note = String(input.note ?? "").trim().slice(0, 2_000);
  const now = new Date();
  const history = nextStatus === current.status
    ? current.history
    : [...current.history, { status: nextStatus, at: now, note: note.slice(0, 500) || undefined }];
  if (nextStatus !== current.status && note) {
    current.comments.push({
      step: nextStatus as ApplicationStatus,
      text: note,
      createdAt: now,
    });
  }
  current.status = nextStatus as typeof current.status;
  current.history = history;
  if (COUNTS_AS_APPLIED.has(nextStatus) && !current.appliedAt) current.appliedAt = now;
  if (typeof input.notes === "string") current.notes = input.notes.slice(0, 10_000);
  if (input.recruiter && typeof input.recruiter === "object") {
    const recruiter = input.recruiter as Record<string, unknown>;
    current.recruiter = {
      name: String(recruiter.name ?? "").trim() || undefined,
      email: String(recruiter.email ?? "").trim().toLowerCase() || undefined,
      phone: String(recruiter.phone ?? "").trim() || undefined,
    };
  }
  if (typeof input.coverLetter === "string") {
    current.coverLetter = { body: input.coverLetter.slice(0, 20_000), updatedAt: now };
  }
  if (input.resumeId === null) current.resume = undefined;
  if (typeof input.resumeId === "string" && Types.ObjectId.isValid(input.resumeId)) {
    current.resume = new Types.ObjectId(input.resumeId);
  }
  await current.save();
  refresh();
  return {
    ...current.toObject(),
    id: String(current._id),
    comments: serializeComments(current.comments ?? []),
    history: serializeHistory(current.history ?? []),
  };
}

export async function addApplicationComment(
  userId: Types.ObjectId,
  id: string,
  input: { step?: unknown; text?: unknown },
) {
  const text = String(input.text ?? "").trim();
  if (!text) throw new Error("Comment text is required.");
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw new Error("Application not found.");

  const rawStep = input.step ? String(input.step) : application.status;
  if (!STATUSES.has(rawStep)) throw new Error("Unknown application step.");

  application.comments.push({
    step: rawStep as ApplicationStatus,
    text: text.slice(0, 2_000),
    createdAt: new Date(),
  });
  await application.save();
  refresh();
  return {
    id: String(application._id),
    comments: serializeComments(application.comments),
  };
}

export async function deleteApplicationComment(
  userId: Types.ObjectId,
  id: string,
  commentId: string,
) {
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw new Error("Application not found.");
  application.comments = application.comments.filter(
    (item) => String(item._id) !== commentId,
  );
  await application.save();
  refresh();
  return {
    id: String(application._id),
    comments: serializeComments(application.comments),
  };
}

function cleanHttpUrl(value: unknown): string | undefined {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export interface TrackExtensionInput {
  applicationId?: string;
  jobUrl?: string;
  title?: string;
  position?: string;
  company?: string;
  location?: string;
  description?: string;
  sourceLabel?: string;
  status?: string;
  submitted?: boolean;
  note?: string;
}

export async function trackExtensionApplication(
  userId: Types.ObjectId,
  input: TrackExtensionInput,
) {
  await connectDB();
  const now = new Date();
  const jobUrl = cleanHttpUrl(input.jobUrl);
  const title = String(input.title ?? input.position ?? "").trim().slice(0, 180) || "Frontend Engineer";
  const company = String(input.company ?? "").trim().slice(0, 180) || "Unknown Company";
  const location = String(input.location ?? "").trim().slice(0, 120) || undefined;
  const description = String(input.description ?? "").trim().slice(0, 12_000);
  const sourceLabel = String(input.sourceLabel ?? "Chrome Extension").trim().slice(0, 80) || "Chrome Extension";
  const note = String(input.note ?? "").trim().slice(0, 1_000);

  const requestedStatus = input.status && STATUSES.has(input.status)
    ? (input.status as ApplicationStatus)
    : input.submitted
      ? "applied"
      : "saved";

  // 1. If a specific applicationId was matched by the extension, update it first
  if (input.applicationId && Types.ObjectId.isValid(input.applicationId)) {
    const existing = await Application.findOne({ _id: input.applicationId, user: userId });
    if (existing) {
      return advanceTrackedApplication(existing, requestedStatus, note, jobUrl, now);
    }
  }

  // 2. Otherwise match or create the Job document
  const dedupeKey = buildJobDedupeKey({
    source: sourceLabel,
    company,
    title,
    applicationUrl: jobUrl,
  });

  let job = await Job.findOne({
    user: userId,
    $or: [
      { dedupeKey },
      ...(jobUrl ? [{ applicationUrl: jobUrl }] : []),
    ],
  });

  if (!job) {
    try {
      job = await Job.create({
        user: userId,
        dedupeKey,
        title,
        company,
        location,
        workMode: /remote/i.test(`${title} ${location ?? ""}`) ? "remote" : "unspecified",
        employmentType: "full_time",
        description,
        requiredSkills: [],
        applicationUrl: jobUrl,
        sourceLabel,
        status: "active",
        discoveredAt: now,
        contentHash: createHash("sha256").update(description || `${company}:${title}`).digest("hex"),
      });
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) {
        throw error;
      }
      job = await Job.findOne({ user: userId, dedupeKey });
      if (!job) throw error;
    }
  }

  // 3. Find or create the Application linked to this Job
  const createdApp = await Application.findOne({ user: userId, job: job._id });
  if (createdApp) {
    return advanceTrackedApplication(createdApp, requestedStatus, note, jobUrl, now);
  }

  const initialNote = note || (requestedStatus === "applied"
    ? `Applied via ${sourceLabel}`
    : `Autofilled via ${sourceLabel}`);

  try {
    const newApp = await Application.create({
      user: userId,
      job: job._id,
      company: job.company,
      position: job.title,
      jobUrl: jobUrl ?? job.applicationUrl,
      status: requestedStatus,
      appliedAt: COUNTS_AS_APPLIED.has(requestedStatus) ? now : undefined,
      history: [{ status: requestedStatus, at: now, note: initialNote }],
      comments: initialNote ? [{ step: requestedStatus, text: initialNote, createdAt: now }] : [],
    });

    refresh();
    return {
      id: String(newApp._id),
      jobId: String(job._id),
      company: newApp.company,
      position: newApp.position,
      status: newApp.status,
      jobUrl: newApp.jobUrl,
      created: true,
    };
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) {
      throw error;
    }
    const raced = await Application.findOne({ user: userId, job: job._id });
    if (!raced) throw error;
    return advanceTrackedApplication(raced, requestedStatus, note, jobUrl, now);
  }
}

async function advanceTrackedApplication(
  application: InstanceType<typeof Application>,
  requestedStatus: ApplicationStatus,
  note: string,
  jobUrl: string | undefined,
  now: Date,
) {
  let changed = false;
  if (jobUrl && !application.jobUrl) {
    application.jobUrl = jobUrl;
    changed = true;
  }

  // Don't downgrade an already-applied / interviewing / shortlisted role back to "saved"
  const alreadyFurther = APPLIED_STAGES.has(application.status) || application.status === "shortlisted";
  const shouldUpdateStatus =
    requestedStatus !== application.status &&
    !(requestedStatus === "saved" && alreadyFurther);

  if (shouldUpdateStatus) {
    application.status = requestedStatus;
    if (COUNTS_AS_APPLIED.has(requestedStatus) && !application.appliedAt) {
      application.appliedAt = now;
    }
    const entryNote = note || (requestedStatus === "applied"
      ? "Applied via Chrome Extension"
      : `Moved to ${requestedStatus}`);
    application.history.push({ status: requestedStatus, at: now, note: entryNote });
    application.comments.push({ step: requestedStatus, text: entryNote, createdAt: now });
    changed = true;
  } else if (note) {
    const duplicate = application.comments.some(
      (c) => c.step === application.status && c.text === note,
    );
    if (!duplicate) {
      application.comments.push({ step: application.status, text: note, createdAt: now });
      changed = true;
    }
  }

  if (changed) {
    await application.save();
    refresh();
  }

  return {
    id: String(application._id),
    jobId: String(application.job),
    company: application.company,
    position: application.position,
    status: application.status,
    jobUrl: application.jobUrl,
    created: false,
  };
}

async function jobFacts(userId: Types.ObjectId, jobId: Types.ObjectId) {
  const job = await Job.findOne({ _id: jobId, user: userId }).select("+description");
  if (!job) throw new Error("Job not found.");
  return {
    title: job.title,
    company: job.company,
    location: job.location,
    workMode: job.workMode,
    description: job.description,
  };
}

export async function draftCoverLetter(userId: Types.ObjectId, id: string) {
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId }).select("+coverLetter");
  if (!application) throw new Error("Application not found.");
  const draft = await generateCoverLetter({
    candidate: await profileFacts(userId),
    job: await jobFacts(userId, application.job),
  });
  application.coverLetter = { body: `${draft.subject}\n\n${draft.body}`, updatedAt: new Date() };
  await application.save();
  refresh();
  return application.coverLetter;
}

export async function draftScreening(userId: Types.ObjectId, id: string, questions: string[]) {
  const cleaned = questions.map((question) => question.trim()).filter(Boolean);
  if (cleaned.length === 0) throw new Error("Add at least one screening question.");
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw new Error("Application not found.");
  const draft = await answerScreeningQuestions({
    candidate: await profileFacts(userId),
    job: await jobFacts(userId, application.job),
    questions: cleaned,
  });
  application.screeningAnswers = draft.answers;
  await application.save();
  refresh();
  return application.screeningAnswers;
}

export async function addFollowUp(userId: Types.ObjectId, id: string, input: Record<string, unknown>) {
  await connectDB();
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw new Error("Application not found.");
  const dueAt = new Date(String(input.dueAt ?? ""));
  if (Number.isNaN(dueAt.getTime())) throw new Error("A follow-up date is required.");
  const followUp = await FollowUp.create({
    user: userId,
    application: application._id,
    dueAt,
    note: String(input.note ?? "").trim() || undefined,
    status: "pending",
  });
  application.followUpDate = dueAt;
  await application.save();
  refresh();
  return followUp;
}

export async function completeFollowUp(userId: Types.ObjectId, id: string) {
  await connectDB();
  const followUp = await FollowUp.findOne({ _id: id, user: userId });
  if (!followUp) throw new Error("Follow-up not found.");
  followUp.status = "done";
  followUp.completedAt = new Date();
  await followUp.save();
  refresh();
  return followUp;
}
