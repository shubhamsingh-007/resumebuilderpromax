import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  Paperclip,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker, DateTimePicker } from "@/components/ui/date-pickers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useModalHistory } from "@/hooks/use-modal-history";
import {
  formatBytes,
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
  validateAttachmentUpload,
} from "@/lib/job-tracker/domain";
import type { BoardResumeSummary } from "@/lib/job-tracker/jobs.functions";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_CATEGORIES,
  ATTACHMENT_CATEGORY_LABELS,
  ATTACHMENT_MAX_FILE_BYTES,
  ATTACHMENT_MAX_USER_BYTES,
  INTERVIEW_OUTCOME_LABELS,
  INTERVIEW_OUTCOMES,
  JOB_TYPE_LABELS,
  JOB_TYPES,
  PRIORITIES,
  PRIORITY_LABELS,
  toSafeHttpUrl,
  WORK_MODE_LABELS,
  WORK_MODES,
  type AttachmentCategory,
  type InterviewOutcome,
  type JobCard,
  type JobContact,
  type JobDetailBundle,
  type JobInterviewRound,
  type JobPriority,
  type JobResumeSnapshot,
  type JobStage,
  type JobType,
  type WorkMode,
} from "@/lib/job-tracker/types";

interface JobDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string | null;
  stages: JobStage[];
  resumes: BoardResumeSummary[];
  loadDetail: (jobId: string) => Promise<JobDetailBundle>;
  onUpdateJob: (patch: Record<string, unknown> & { id: string }) => Promise<JobCard>;
  onArchiveToggle: (job: JobCard) => Promise<void>;
  onPermanentDelete: (job: JobCard) => Promise<void>;
  onUpsertContact: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteContact: (id: string, jobId: string) => Promise<void>;
  onUpsertInterview: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteInterview: (id: string, jobId: string) => Promise<void>;
  onUpsertOffer: (payload: Record<string, unknown>) => Promise<void>;
  onAttachSnapshot: (job: JobCard) => void;
  onOpenSnapshot: (snapshot: JobResumeSnapshot) => void;
  onUploadAttachment: (payload: {
    jobId: string;
    fileName: string;
    mimeType: string;
    category: AttachmentCategory;
    base64Content: string;
  }) => Promise<void>;
  onGetSignedUrl: (
    attachmentId: string,
    download?: boolean,
  ) => Promise<{ signedUrl: string; fileName: string; mimeType: string }>;
  onDeleteAttachment: (attachmentId: string, jobId: string) => Promise<void>;
  refreshToken: number;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function JobDetailSheet({
  open,
  onOpenChange,
  jobId,
  stages,
  loadDetail,
  onUpdateJob,
  onArchiveToggle,
  onPermanentDelete,
  onUpsertContact,
  onDeleteContact,
  onUpsertInterview,
  onDeleteInterview,
  onUpsertOffer,
  onAttachSnapshot,
  onOpenSnapshot,
  onUploadAttachment,
  onGetSignedUrl,
  onDeleteAttachment,
  refreshToken,
}: JobDetailSheetProps) {
  const [bundle, setBundle] = useState<JobDetailBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingCore, setSavingCore] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingEntryDelete, setPendingEntryDelete] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);

  // Core editable fields
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [stageId, setStageId] = useState("");
  const [priority, setPriority] = useState<JobPriority>("medium");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState<WorkMode>("unspecified");
  const [jobType, setJobType] = useState<JobType>("full_time");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [datePosted, setDatePosted] = useState("");
  const [dateApplied, setDateApplied] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  // Contact form
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cRole, setCRole] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cLinkedin, setCLinkedin] = useState("");
  const [cLastContacted, setCLastContacted] = useState("");
  const [cNotes, setCNotes] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  // Interview form
  const [editingInterviewId, setEditingInterviewId] = useState<string | null>(null);
  const [interviewFormOpen, setInterviewFormOpen] = useState(false);
  const [iRoundType, setIRoundType] = useState("");
  const [iScheduledAt, setIScheduledAt] = useState("");
  const [iInterviewer, setIInterviewer] = useState("");
  const [iFormatOrLink, setIFormatOrLink] = useState("");
  const [iOutcome, setIOutcome] = useState<InterviewOutcome>("pending");
  const [iPrepNotes, setIPrepNotes] = useState("");
  const [iQuestions, setIQuestions] = useState("");
  const [iFollowUp, setIFollowUp] = useState("");
  const [savingInterview, setSavingInterview] = useState(false);

  // Offer form
  const [postedMin, setPostedMin] = useState("");
  const [postedMax, setPostedMax] = useState("");
  const [expectedSalary, setExpectedSalary] = useState("");
  const [offeredBase, setOfferedBase] = useState("");
  const [offeredBonus, setOfferedBonus] = useState("");
  const [offeredEquity, setOfferedEquity] = useState("");
  const [offeredBenefits, setOfferedBenefits] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [responseDeadline, setResponseDeadline] = useState("");
  const [negotiationNotes, setNegotiationNotes] = useState("");

  // Attachments
  const [attCategory, setAttCategory] = useState<AttachmentCategory>("cover_letter");
  const [uploadingAtt, setUploadingAtt] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ url: string; name: string; mime: string } | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hydrateCoreForm = (data: JobDetailBundle) => {
    const j = data.job;
    setTitle(j.title);
    setCompany(j.company);
    setStageId(j.stage_id);
    setPriority(j.priority);
    setLocation(j.location ?? "");
    setWorkMode(j.work_mode);
    setJobType(j.job_type);
    setSourceUrl(j.source_url ?? "");
    setSourceName(j.source_name ?? "");
    setDatePosted(j.date_posted ?? "");
    setDateApplied(j.date_applied ?? "");
    setDescription(j.description ?? "");
    setNotes(j.notes ?? "");
  };

  const hydrateOfferForm = (data: JobDetailBundle) => {
    const o = data.offer;
    setPostedMin(o?.posted_salary_min != null ? String(o.posted_salary_min) : "");
    setPostedMax(o?.posted_salary_max != null ? String(o.posted_salary_max) : "");
    setExpectedSalary(o?.expected_salary != null ? String(o.expected_salary) : "");
    setOfferedBase(o?.offered_base != null ? String(o.offered_base) : "");
    setOfferedBonus(o?.offered_bonus != null ? String(o.offered_bonus) : "");
    setOfferedEquity(o?.offered_equity ?? "");
    setOfferedBenefits(o?.offered_benefits ?? "");
    setCurrency(o?.currency ?? "USD");
    setResponseDeadline(o?.response_deadline ?? "");
    setNegotiationNotes(o?.negotiation_notes ?? "");
  };

  const isCoreFormDirty = (prev: JobDetailBundle | null): boolean => {
    if (!prev) return false;
    const j = prev.job;
    return (
      title !== j.title ||
      company !== j.company ||
      stageId !== j.stage_id ||
      priority !== j.priority ||
      location !== (j.location ?? "") ||
      workMode !== j.work_mode ||
      jobType !== j.job_type ||
      sourceUrl !== (j.source_url ?? "") ||
      sourceName !== (j.source_name ?? "") ||
      datePosted !== (j.date_posted ?? "") ||
      dateApplied !== (j.date_applied ?? "") ||
      description !== (j.description ?? "") ||
      notes !== (j.notes ?? "")
    );
  };

  const isOfferFormDirty = (prev: JobDetailBundle | null): boolean => {
    if (!prev) return false;
    const o = prev.offer;
    return (
      postedMin !== (o?.posted_salary_min != null ? String(o.posted_salary_min) : "") ||
      postedMax !== (o?.posted_salary_max != null ? String(o.posted_salary_max) : "") ||
      expectedSalary !== (o?.expected_salary != null ? String(o.expected_salary) : "") ||
      offeredBase !== (o?.offered_base != null ? String(o.offered_base) : "") ||
      offeredBonus !== (o?.offered_bonus != null ? String(o.offered_bonus) : "") ||
      offeredEquity !== (o?.offered_equity ?? "") ||
      offeredBenefits !== (o?.offered_benefits ?? "") ||
      currency !== (o?.currency ?? "USD") ||
      responseDeadline !== (o?.response_deadline ?? "") ||
      negotiationNotes !== (o?.negotiation_notes ?? "")
    );
  };

  const isContactFormDirty = (): boolean => {
    if (!contactFormOpen) return false;
    if (editingContactId) {
      const existing = bundle?.contacts.find((c) => c.id === editingContactId);
      if (!existing) return false;
      return (
        cName !== (existing.name ?? "") ||
        cRole !== (existing.role ?? "") ||
        cEmail !== (existing.email ?? "") ||
        cPhone !== (existing.phone ?? "") ||
        cLinkedin !== (existing.linkedin_url ?? "") ||
        cLastContacted !== (existing.last_contacted_at ?? "") ||
        cNotes !== (existing.notes ?? "")
      );
    }
    return Boolean(
      cName.trim() ||
        cRole.trim() ||
        cEmail.trim() ||
        cPhone.trim() ||
        cLinkedin.trim() ||
        cLastContacted ||
        cNotes.trim(),
    );
  };

  const isInterviewFormDirty = (): boolean => {
    if (!interviewFormOpen) return false;
    if (editingInterviewId) {
      const existing = bundle?.interviews.find((r) => r.id === editingInterviewId);
      if (!existing) return false;
      return (
        iRoundType !== (existing.round_type ?? "") ||
        iScheduledAt !== utcIsoToLocalDateTimeInput(existing.scheduled_at) ||
        iInterviewer !== (existing.interviewer ?? "") ||
        iFormatOrLink !== (existing.format_or_link ?? "") ||
        iOutcome !== (existing.outcome ?? "pending") ||
        iPrepNotes !== (existing.prep_notes ?? "") ||
        iQuestions !== (existing.questions_asked ?? "") ||
        iFollowUp !== (existing.follow_up_notes ?? "")
      );
    }
    return Boolean(
      iRoundType.trim() ||
        iScheduledAt ||
        iInterviewer.trim() ||
        iFormatOrLink.trim() ||
        iOutcome !== "pending" ||
        iPrepNotes.trim() ||
        iQuestions.trim() ||
        iFollowUp.trim(),
    );
  };

  const autoSavingRef = useRef(false);

  const handleRequestClose = async () => {
    if (autoSavingRef.current) return;
    if (!bundle) {
      onOpenChange(false);
      return;
    }
    const coreDirty = isCoreFormDirty(bundle);
    const offerDirty = isOfferFormDirty(bundle);
    const contactDirty = isContactFormDirty();
    const interviewDirty = isInterviewFormDirty();
    if (!coreDirty && !offerDirty && !contactDirty && !interviewDirty) {
      onOpenChange(false);
      return;
    }
    if (coreDirty && (!title.trim() || !company.trim())) {
      setActionError("Job title and company are required before closing.");
      return;
    }
    if (contactDirty && !cName.trim()) {
      setActionError("Contact name is required to save this contact before closing.");
      return;
    }
    if (interviewDirty && !iRoundType.trim()) {
      setActionError("Interview round type is required to save this round before closing.");
      return;
    }

    autoSavingRef.current = true;
    setActionError(null);
    try {
      if (coreDirty) {
        setSavingCore(true);
        await onUpdateJob({
          id: bundle.job.id,
          title: title.trim(),
          company: company.trim(),
          stage_id: stageId,
          priority,
          location: location.trim(),
          work_mode: workMode,
          job_type: jobType,
          source_url: sourceUrl.trim(),
          source_name: sourceName.trim(),
          date_posted: datePosted || null,
          date_applied: dateApplied || null,
          description,
          notes,
        });
        setSavingCore(false);
      }
      if (offerDirty) {
        setSavingOffer(true);
        await onUpsertOffer({
          job_id: bundle.job.id,
          posted_salary_min: parseOptionalNumber(postedMin),
          posted_salary_max: parseOptionalNumber(postedMax),
          expected_salary: parseOptionalNumber(expectedSalary),
          offered_base: parseOptionalNumber(offeredBase),
          offered_bonus: parseOptionalNumber(offeredBonus),
          offered_equity: offeredEquity.trim(),
          offered_benefits: offeredBenefits.trim(),
          currency: currency.trim() || "USD",
          response_deadline: responseDeadline || null,
          negotiation_notes: negotiationNotes,
        });
        setSavingOffer(false);
      }
      if (contactDirty) {
        setSavingContact(true);
        await onUpsertContact({
          ...(editingContactId ? { id: editingContactId } : {}),
          job_id: bundle.job.id,
          name: cName.trim(),
          role: cRole.trim(),
          email: cEmail.trim(),
          phone: cPhone.trim(),
          linkedin_url: cLinkedin.trim(),
          last_contacted_at: cLastContacted || null,
          notes: cNotes,
        });
        setContactFormOpen(false);
        setSavingContact(false);
      }
      if (interviewDirty) {
        setSavingInterview(true);
        await onUpsertInterview({
          ...(editingInterviewId ? { id: editingInterviewId } : {}),
          job_id: bundle.job.id,
          round_type: iRoundType.trim(),
          scheduled_at: localDateTimeInputToUtcIso(iScheduledAt),
          interviewer: iInterviewer.trim(),
          format_or_link: iFormatOrLink.trim(),
          outcome: iOutcome,
          prep_notes: iPrepNotes,
          questions_asked: iQuestions,
          follow_up_notes: iFollowUp,
        });
        setInterviewFormOpen(false);
        setSavingInterview(false);
      }
      onOpenChange(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save your changes before closing.",
      );
    } finally {
      autoSavingRef.current = false;
      setSavingCore(false);
      setSavingOffer(false);
      setSavingContact(false);
      setSavingInterview(false);
    }
  };

  useModalHistory(open, () => void handleRequestClose(), "job-detail-sheet");
  useModalHistory(Boolean(previewUrl), () => setPreviewUrl(null), "job-attachment-preview");

  const hasUnsavedWork =
    open &&
    (isCoreFormDirty(bundle) ||
      isOfferFormDirty(bundle) ||
      isContactFormDirty() ||
      isInterviewFormDirty() ||
      savingCore ||
      savingOffer ||
      savingContact ||
      savingInterview);

  useEffect(() => {
    if (!hasUnsavedWork) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedWork]);

  const reload = async (id: string, opts: { forceCore?: boolean; forceOffer?: boolean } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadDetail(id);
      const isSameJob = bundle?.job.id === data.job.id;
      const shouldHydrateCore = !isSameJob || opts.forceCore || !isCoreFormDirty(bundle);
      const shouldHydrateOffer = !isSameJob || opts.forceOffer || !isOfferFormDirty(bundle);
      setBundle(data);
      if (shouldHydrateCore) hydrateCoreForm(data);
      if (shouldHydrateOffer) hydrateOfferForm(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load job details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && jobId) {
      void reload(jobId);
    } else if (!open) {
      setBundle(null);
      setActionError(null);
      setContactFormOpen(false);
      setInterviewFormOpen(false);
      setPreviewUrl(null);
      setPendingEntryDelete(null);
    }
  }, [open, jobId, refreshToken]);

  const handleSaveCore = async () => {
    if (!bundle) return;
    if (!title.trim() || !company.trim()) {
      setActionError("Job title and company are required.");
      return;
    }
    setSavingCore(true);
    setActionError(null);
    try {
      await onUpdateJob({
        id: bundle.job.id,
        title: title.trim(),
        company: company.trim(),
        stage_id: stageId,
        priority,
        location: location.trim(),
        work_mode: workMode,
        job_type: jobType,
        source_url: sourceUrl.trim(),
        source_name: sourceName.trim(),
        date_posted: datePosted || null,
        date_applied: dateApplied || null,
        description,
        notes,
      });
      await reload(bundle.job.id, { forceCore: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save job details.");
    } finally {
      setSavingCore(false);
    }
  };

  const openContactForm = (contact?: JobContact) => {
    setActionError(null);
    setEditingContactId(contact?.id ?? null);
    setCName(contact?.name ?? "");
    setCRole(contact?.role ?? "");
    setCEmail(contact?.email ?? "");
    setCPhone(contact?.phone ?? "");
    setCLinkedin(contact?.linkedin_url ?? "");
    setCLastContacted(contact?.last_contacted_at ?? "");
    setCNotes(contact?.notes ?? "");
    setContactFormOpen(true);
  };

  const handleSaveContact = async () => {
    if (!bundle) return;
    if (!cName.trim()) {
      setActionError("Contact name is required.");
      return;
    }
    setSavingContact(true);
    setActionError(null);
    try {
      await onUpsertContact({
        ...(editingContactId ? { id: editingContactId } : {}),
        job_id: bundle.job.id,
        name: cName.trim(),
        role: cRole.trim(),
        email: cEmail.trim(),
        phone: cPhone.trim(),
        linkedin_url: cLinkedin.trim(),
        last_contacted_at: cLastContacted || null,
        notes: cNotes,
      });
      setContactFormOpen(false);
      await reload(bundle.job.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save contact.");
    } finally {
      setSavingContact(false);
    }
  };

  const openInterviewForm = (round?: JobInterviewRound) => {
    setActionError(null);
    setEditingInterviewId(round?.id ?? null);
    setIRoundType(round?.round_type ?? "");
    setIScheduledAt(utcIsoToLocalDateTimeInput(round?.scheduled_at));
    setIInterviewer(round?.interviewer ?? "");
    setIFormatOrLink(round?.format_or_link ?? "");
    setIOutcome(round?.outcome ?? "pending");
    setIPrepNotes(round?.prep_notes ?? "");
    setIQuestions(round?.questions_asked ?? "");
    setIFollowUp(round?.follow_up_notes ?? "");
    setInterviewFormOpen(true);
  };

  const handleSaveInterview = async () => {
    if (!bundle) return;
    if (!iRoundType.trim()) {
      setActionError("Interview round type is required.");
      return;
    }
    setSavingInterview(true);
    setActionError(null);
    try {
      await onUpsertInterview({
        ...(editingInterviewId ? { id: editingInterviewId } : {}),
        job_id: bundle.job.id,
        round_type: iRoundType.trim(),
        scheduled_at: localDateTimeInputToUtcIso(iScheduledAt),
        interviewer: iInterviewer.trim(),
        format_or_link: iFormatOrLink.trim(),
        outcome: iOutcome,
        prep_notes: iPrepNotes,
        questions_asked: iQuestions,
        follow_up_notes: iFollowUp,
      });
      setInterviewFormOpen(false);
      await reload(bundle.job.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save interview round.");
    } finally {
      setSavingInterview(false);
    }
  };

  const handleSaveOffer = async () => {
    if (!bundle) return;
    setSavingOffer(true);
    setActionError(null);
    try {
      await onUpsertOffer({
        job_id: bundle.job.id,
        posted_salary_min: parseOptionalNumber(postedMin),
        posted_salary_max: parseOptionalNumber(postedMax),
        expected_salary: parseOptionalNumber(expectedSalary),
        offered_base: parseOptionalNumber(offeredBase),
        offered_bonus: parseOptionalNumber(offeredBonus),
        offered_equity: offeredEquity.trim(),
        offered_benefits: offeredBenefits.trim(),
        currency: currency.trim() || "USD",
        response_deadline: responseDeadline || null,
        negotiation_notes: negotiationNotes,
      });
      await reload(bundle.job.id, { forceOffer: true });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save salary and offer details.",
      );
    } finally {
      setSavingOffer(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !bundle) return;
    setAttError(null);

    const check = validateAttachmentUpload({
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      currentUserBytes: bundle.userStorageUsedBytes,
    });
    if (!check.ok) {
      setAttError(check.error ?? "File cannot be uploaded.");
      return;
    }

    setUploadingAtt(true);
    try {
      const base64Content = await fileToBase64(file);
      await onUploadAttachment({
        jobId: bundle.job.id,
        fileName: file.name,
        mimeType: file.type,
        category: attCategory,
        base64Content,
      });
      await reload(bundle.job.id);
    } catch (err) {
      setAttError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleDownloadOrPreview = async (attachmentId: string, mode: "preview" | "download") => {
    try {
      const { signedUrl, fileName, mimeType } = await onGetSignedUrl(
        attachmentId,
        mode === "download",
      );
      if (mode === "preview") {
        setPreviewUrl({ url: signedUrl, name: fileName, mime: mimeType });
      } else {
        const a = document.createElement("a");
        a.href = signedUrl;
        a.download = fileName;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.click();
      }
    } catch (err) {
      setAttError(err instanceof Error ? err.message : "Could not open file.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!bundle) return;
    setDeleting(true);
    setActionError(null);
    try {
      await onPermanentDelete(bundle.job);
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete job.");
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmEntryDelete = async () => {
    if (!pendingEntryDelete) return;
    setDeletingEntry(true);
    setActionError(null);
    try {
      await pendingEntryDelete.onConfirm();
      setPendingEntryDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete item.");
      setPendingEntryDelete(null);
    } finally {
      setDeletingEntry(false);
    }
  };

  const quotaPct = bundle
    ? Math.min(100, Math.round((bundle.userStorageUsedBytes / ATTACHMENT_MAX_USER_BYTES) * 100))
    : 0;

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChange(true);
          else void handleRequestClose();
        }}
      >
        <SheetContent className="w-full max-w-none sm:max-w-2xl h-[100dvh] overflow-y-auto p-0 bg-[#FBF8F6] pb-safe">
          <SheetHeader className="px-4 sm:px-6 py-3.5 sm:py-4 pt-safe bg-white border-b border-[#ECE7E4] sticky top-0 z-10">
            <div className="flex items-start justify-between gap-3 pr-8">
              <div className="min-w-0">
                <SheetTitle className="text-lg font-extrabold text-[#18152B] truncate">
                  {bundle?.job.title || "Job Details"}
                </SheetTitle>
                <SheetDescription className="text-xs text-slate-600 flex items-center gap-2 mt-0.5">
                  <span>{bundle?.job.company || "Loading…"}</span>
                  {bundle?.job.archived_at && (
                    <Badge variant="secondary" className="text-[10px]">
                      Archived
                    </Badge>
                  )}
                </SheetDescription>
              </div>
              {bundle && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    onClick={async () => {
                      setActionError(null);
                      try {
                        await onArchiveToggle(bundle.job);
                        await reload(bundle.job.id);
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : "Could not update archive status.",
                        );
                      }
                    }}
                  >
                    {bundle.job.archived_at ? (
                      <>
                        <ArchiveRestore className="w-3.5 h-3.5" /> Restore
                      </>
                    ) : (
                      <>
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                    title="Permanently delete job"
                    aria-label="Permanently delete job"
                    onClick={() => setConfirmDeleteOpen(true)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          </SheetHeader>

          <div className="p-5 sm:p-6">
            {actionError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2"
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="text-rose-700 font-semibold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            {loading && !bundle ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading job details…
              </div>
            ) : error ? (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700"
              >
                {error}
              </div>
            ) : bundle ? (
              <Tabs defaultValue="details" className="space-y-4">
                <TabsList className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar justify-start w-full h-auto gap-1 bg-white border border-[#ECE7E4] p-1 rounded-xl">
                  <TabsTrigger
                    value="details"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <Briefcase className="w-3.5 h-3.5" /> Details
                  </TabsTrigger>
                  <TabsTrigger
                    value="contacts"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <Users className="w-3.5 h-3.5" /> Contacts ({bundle.contacts.length})
                  </TabsTrigger>
                  <TabsTrigger
                    value="interviews"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Interviews ({bundle.interviews.length})
                  </TabsTrigger>
                  <TabsTrigger
                    value="offer"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <DollarSign className="w-3.5 h-3.5" /> Salary & Offer
                  </TabsTrigger>
                  <TabsTrigger
                    value="attachments"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <Paperclip className="w-3.5 h-3.5" /> Files ({bundle.attachments.length})
                  </TabsTrigger>
                  <TabsTrigger
                    value="activity"
                    className="shrink-0 min-h-[38px] sm:min-h-0 text-xs gap-1"
                  >
                    <History className="w-3.5 h-3.5" /> Activity
                  </TabsTrigger>
                </TabsList>

                {/* DETAILS + RESUME SNAPSHOTS */}
                <TabsContent value="details" className="space-y-4">
                  <div className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#18152B]">Resume Sent</h3>
                        <p className="text-[11px] text-slate-600">
                          Frozen snapshots captured at send time remain unchanged even if you edit
                          the resume later.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1"
                        onClick={() => onAttachSnapshot(bundle.job)}
                      >
                        <FileText className="w-3.5 h-3.5" /> Attach Snapshot
                      </Button>
                    </div>

                    {bundle.snapshots.length === 0 ? (
                      <p className="text-xs text-slate-600 italic">
                        No resume snapshot attached yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {bundle.snapshots.map((snap) => (
                          <div
                            key={snap.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4]"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#18152B] truncate">
                                {snap.resume_name}{" "}
                                <span className="text-slate-600 font-normal">
                                  (Rev {snap.resume_revision})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600">
                                Captured {new Date(snap.captured_at).toLocaleString()}
                              </div>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="h-7 text-xs gap-1 shrink-0"
                              onClick={() => onOpenSnapshot(snap)}
                            >
                              <Eye className="w-3 h-3" /> Open Read-Only
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="detail-title">Job Title</Label>
                        <Input
                          id="detail-title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-company">Company</Label>
                        <Input
                          id="detail-company"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="detail-stage">Stage</Label>
                        <select
                          id="detail-stage"
                          value={stageId}
                          onChange={(e) => setStageId(e.target.value)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {stages.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-priority">Priority</Label>
                        <select
                          id="detail-priority"
                          value={priority}
                          onChange={(e) => setPriority(e.target.value as JobPriority)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_LABELS[p]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="detail-location">Location</Label>
                        <Input
                          id="detail-location"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-workmode">Work Mode</Label>
                        <select
                          id="detail-workmode"
                          value={workMode}
                          onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {WORK_MODES.map((m) => (
                            <option key={m} value={m}>
                              {WORK_MODE_LABELS[m]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-jobtype">Job Type</Label>
                        <select
                          id="detail-jobtype"
                          value={jobType}
                          onChange={(e) => setJobType(e.target.value as JobType)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {JOB_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {JOB_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="detail-url">Job Link</Label>
                        <div className="flex gap-1.5">
                          <Input
                            id="detail-url"
                            type="url"
                            value={sourceUrl}
                            onChange={(e) => setSourceUrl(e.target.value)}
                          />
                          {(() => {
                            const safeUrl = toSafeHttpUrl(sourceUrl);
                            if (!safeUrl) return null;
                            return (
                              <Button type="button" variant="outline" size="icon" asChild>
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label="Open job link"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              </Button>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-source">Source</Label>
                        <Input
                          id="detail-source"
                          placeholder="LinkedIn, Referral, Company site…"
                          value={sourceName}
                          onChange={(e) => setSourceName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="detail-date-posted">Date Posted</Label>
                        <DatePicker
                          id="detail-date-posted"
                          ariaLabel="Date Posted"
                          placeholder="Select date posted"
                          value={datePosted}
                          onChange={setDatePosted}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="detail-date-applied">Date Applied</Label>
                        <DatePicker
                          id="detail-date-applied"
                          ariaLabel="Date Applied"
                          placeholder="Select date applied"
                          value={dateApplied}
                          onChange={setDateApplied}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="detail-description">Job Description</Label>
                      <Textarea
                        id="detail-description"
                        rows={5}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="detail-notes">Notes</Label>
                      <Textarea
                        id="detail-notes"
                        rows={3}
                        placeholder="Free-text notes, talking points, red flags…"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={handleSaveCore}
                        disabled={savingCore}
                        className="bg-[#18152B] hover:bg-[#272245] text-white gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" /> {savingCore ? "Saving…" : "Save Changes"}
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* CONTACTS */}
                <TabsContent value="contacts" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-600">
                      Recruiters, hiring managers, and referrals for this role. Private to your
                      account.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => openContactForm()}
                      className="gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Contact
                    </Button>
                  </div>

                  {contactFormOpen && (
                    <div className="bg-white rounded-2xl border border-[#BE185D]/30 p-4 space-y-3">
                      <h4 className="text-sm font-bold text-[#18152B]">
                        {editingContactId ? "Edit Contact" : "New Contact"}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          aria-label="Contact name"
                          placeholder="Name *"
                          value={cName}
                          onChange={(e) => setCName(e.target.value)}
                        />
                        <Input
                          aria-label="Contact role"
                          placeholder="Role (e.g. Recruiter)"
                          value={cRole}
                          onChange={(e) => setCRole(e.target.value)}
                        />
                        <Input
                          aria-label="Contact email"
                          placeholder="Email"
                          type="email"
                          value={cEmail}
                          onChange={(e) => setCEmail(e.target.value)}
                        />
                        <Input
                          aria-label="Contact phone"
                          placeholder="Phone"
                          value={cPhone}
                          onChange={(e) => setCPhone(e.target.value)}
                        />
                        <Input
                          aria-label="Contact LinkedIn URL"
                          placeholder="LinkedIn URL"
                          value={cLinkedin}
                          onChange={(e) => setCLinkedin(e.target.value)}
                        />
                        <div className="space-y-1">
                          <Label className="text-[11px] text-slate-600">Last Contacted</Label>
                          <DatePicker
                            ariaLabel="Last Contacted"
                            placeholder="Select date"
                            value={cLastContacted}
                            onChange={setCLastContacted}
                          />
                        </div>
                      </div>
                      <Textarea
                        aria-label="Contact notes"
                        rows={2}
                        placeholder="Notes"
                        value={cNotes}
                        onChange={(e) => setCNotes(e.target.value)}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setContactFormOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSaveContact}
                          disabled={savingContact || !cName.trim()}
                        >
                          {savingContact ? "Saving…" : "Save Contact"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {bundle.contacts.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#ECE7E4] p-8 text-center text-xs text-slate-600">
                      No contacts added yet.
                    </div>
                  ) : (
                    bundle.contacts.map((c) => (
                      <div
                        key={c.id}
                        className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#18152B]">{c.name}</div>
                            {c.role && <div className="text-xs text-slate-600">{c.role}</div>}
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => openContactForm(c)}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-slate-600 hover:text-rose-600"
                              aria-label={`Delete ${c.name}`}
                              onClick={() =>
                                setPendingEntryDelete({
                                  title: `Delete contact "${c.name}"?`,
                                  description: `This will permanently remove ${c.name} from this job's contacts. This cannot be undone.`,
                                  onConfirm: async () => {
                                    await onDeleteContact(c.id, bundle.job.id);
                                    await reload(bundle.job.id);
                                  },
                                })
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                          {c.email && <span>{c.email}</span>}
                          {c.phone && <span>{c.phone}</span>}
                          {(() => {
                            const safeLinkedin = toSafeHttpUrl(c.linkedin_url);
                            if (!safeLinkedin) return null;
                            return (
                              <a
                                href={safeLinkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#BE185D] hover:underline"
                              >
                                LinkedIn
                              </a>
                            );
                          })()}
                          {c.last_contacted_at && <span>Last contact: {c.last_contacted_at}</span>}
                        </div>
                        {c.notes && (
                          <p className="text-xs text-slate-600 whitespace-pre-line pt-1">
                            {c.notes}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </TabsContent>

                {/* INTERVIEW ROUNDS */}
                <TabsContent value="interviews" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-600">
                      Track each interview round, prep notes, and questions asked.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => openInterviewForm()}
                      className="gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Round
                    </Button>
                  </div>

                  {interviewFormOpen && (
                    <div className="bg-white rounded-2xl border border-[#BE185D]/30 p-4 space-y-3">
                      <h4 className="text-sm font-bold text-[#18152B]">
                        {editingInterviewId ? "Edit Interview Round" : "New Interview Round"}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          aria-label="Interview round type"
                          placeholder="Round type * (e.g. Technical Screen)"
                          value={iRoundType}
                          onChange={(e) => setIRoundType(e.target.value)}
                        />
                        <DateTimePicker
                          ariaLabel="Interview Date and Time"
                          placeholder="Select date & time"
                          value={iScheduledAt}
                          onChange={setIScheduledAt}
                        />
                        <Input
                          aria-label="Interviewers"
                          placeholder="Interviewer(s)"
                          value={iInterviewer}
                          onChange={(e) => setIInterviewer(e.target.value)}
                        />
                        <Input
                          aria-label="Format or meeting link"
                          placeholder="Format or meeting link"
                          value={iFormatOrLink}
                          onChange={(e) => setIFormatOrLink(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="interview-outcome" className="text-xs">
                          Outcome
                        </Label>
                        <select
                          id="interview-outcome"
                          value={iOutcome}
                          onChange={(e) => setIOutcome(e.target.value as InterviewOutcome)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {INTERVIEW_OUTCOMES.map((o) => (
                            <option key={o} value={o}>
                              {INTERVIEW_OUTCOME_LABELS[o]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Textarea
                        aria-label="Prep notes"
                        rows={2}
                        placeholder="Prep notes"
                        value={iPrepNotes}
                        onChange={(e) => setIPrepNotes(e.target.value)}
                      />
                      <Textarea
                        aria-label="Questions asked"
                        rows={2}
                        placeholder="Questions asked"
                        value={iQuestions}
                        onChange={(e) => setIQuestions(e.target.value)}
                      />
                      <Textarea
                        aria-label="Follow-up notes"
                        rows={2}
                        placeholder="Follow-up notes"
                        value={iFollowUp}
                        onChange={(e) => setIFollowUp(e.target.value)}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setInterviewFormOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSaveInterview}
                          disabled={savingInterview || !iRoundType.trim()}
                        >
                          {savingInterview ? "Saving…" : "Save Round"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {bundle.interviews.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#ECE7E4] p-8 text-center text-xs text-slate-600">
                      No interview rounds logged yet.
                    </div>
                  ) : (
                    bundle.interviews.map((round) => (
                      <div
                        key={round.id}
                        className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#18152B]">
                                {round.round_type}
                              </span>
                              <Badge variant="secondary" className="text-[10px]">
                                {INTERVIEW_OUTCOME_LABELS[round.outcome]}
                              </Badge>
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                              {round.scheduled_at && (
                                <span>{new Date(round.scheduled_at).toLocaleString()}</span>
                              )}
                              {round.interviewer && <span>With {round.interviewer}</span>}
                              {round.format_or_link && <span>{round.format_or_link}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => openInterviewForm(round)}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-slate-600 hover:text-rose-600"
                              aria-label={`Delete ${round.round_type}`}
                              onClick={() =>
                                setPendingEntryDelete({
                                  title: `Delete "${round.round_type}"?`,
                                  description: `This will permanently remove the "${round.round_type}" interview round and its notes. This cannot be undone.`,
                                  onConfirm: async () => {
                                    await onDeleteInterview(round.id, bundle.job.id);
                                    await reload(bundle.job.id);
                                  },
                                })
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                        {round.prep_notes && (
                          <div className="text-xs">
                            <span className="font-semibold text-[#18152B]">Prep: </span>
                            <span className="text-slate-600 whitespace-pre-line">
                              {round.prep_notes}
                            </span>
                          </div>
                        )}
                        {round.questions_asked && (
                          <div className="text-xs">
                            <span className="font-semibold text-[#18152B]">Questions: </span>
                            <span className="text-slate-600 whitespace-pre-line">
                              {round.questions_asked}
                            </span>
                          </div>
                        )}
                        {round.follow_up_notes && (
                          <div className="text-xs">
                            <span className="font-semibold text-[#18152B]">Follow-up: </span>
                            <span className="text-slate-600 whitespace-pre-line">
                              {round.follow_up_notes}
                            </span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </TabsContent>

                {/* SALARY & OFFER */}
                <TabsContent value="offer">
                  <div className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-4">
                    <p className="text-xs text-slate-600">
                      Compensation and offer details are private to your account and never logged in
                      activity history.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="offer-currency">Currency</Label>
                        <Input
                          id="offer-currency"
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          placeholder="USD"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="offer-posted-min">Posted Min</Label>
                        <Input
                          id="offer-posted-min"
                          type="number"
                          min="0"
                          value={postedMin}
                          onChange={(e) => setPostedMin(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="offer-posted-max">Posted Max</Label>
                        <Input
                          id="offer-posted-max"
                          type="number"
                          min="0"
                          value={postedMax}
                          onChange={(e) => setPostedMax(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="offer-expected">Expected Salary</Label>
                        <Input
                          id="offer-expected"
                          type="number"
                          min="0"
                          value={expectedSalary}
                          onChange={(e) => setExpectedSalary(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="offer-base">Offered Base</Label>
                        <Input
                          id="offer-base"
                          type="number"
                          min="0"
                          value={offeredBase}
                          onChange={(e) => setOfferedBase(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="offer-bonus">Offered Bonus</Label>
                        <Input
                          id="offer-bonus"
                          type="number"
                          min="0"
                          value={offeredBonus}
                          onChange={(e) => setOfferedBonus(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="offer-equity">Equity / Stock</Label>
                        <Input
                          id="offer-equity"
                          placeholder="e.g. $40k/yr RSUs, 4-year vest"
                          value={offeredEquity}
                          onChange={(e) => setOfferedEquity(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="offer-deadline">Deadline to Respond</Label>
                        <DatePicker
                          id="offer-deadline"
                          ariaLabel="Deadline to Respond"
                          placeholder="Select deadline"
                          value={responseDeadline}
                          onChange={setResponseDeadline}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="offer-benefits">Benefits</Label>
                      <Textarea
                        id="offer-benefits"
                        rows={2}
                        placeholder="Health, 401k match, PTO, remote stipend…"
                        value={offeredBenefits}
                        onChange={(e) => setOfferedBenefits(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="offer-neg">Negotiation Notes</Label>
                      <Textarea
                        id="offer-neg"
                        rows={3}
                        value={negotiationNotes}
                        onChange={(e) => setNegotiationNotes(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={handleSaveOffer}
                        disabled={savingOffer}
                        className="bg-[#18152B] hover:bg-[#272245] text-white gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />{" "}
                        {savingOffer ? "Saving…" : "Save Salary & Offer"}
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* ATTACHMENTS */}
                <TabsContent value="attachments" className="space-y-3">
                  <div className="bg-white rounded-2xl border border-[#ECE7E4] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#18152B]">Upload Attachment</h3>
                        <p className="text-[11px] text-slate-600">
                          PDF, DOCX, DOC, TXT, PNG, JPG, WEBP · Max{" "}
                          {formatBytes(ATTACHMENT_MAX_FILE_BYTES)} per file
                        </p>
                      </div>
                      <div className="text-[11px] text-slate-600 tabular-nums">
                        Storage: <strong>{formatBytes(bundle.userStorageUsedBytes)}</strong> /{" "}
                        {formatBytes(ATTACHMENT_MAX_USER_BYTES)}
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${quotaPct > 85 ? "bg-rose-500" : "bg-[#BE185D]"}`}
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Attachment category"
                        value={attCategory}
                        onChange={(e) => setAttCategory(e.target.value as AttachmentCategory)}
                        className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        {ATTACHMENT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {ATTACHMENT_CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ATTACHMENT_ACCEPT}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={uploadingAtt}
                        onClick={() => fileInputRef.current?.click()}
                        className="gap-1.5"
                      >
                        {uploadingAtt ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        {uploadingAtt ? "Uploading…" : "Choose File"}
                      </Button>
                    </div>

                    {attError && (
                      <div
                        role="alert"
                        className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700"
                      >
                        {attError}
                      </div>
                    )}
                  </div>

                  {bundle.attachments.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#ECE7E4] p-8 text-center text-xs text-slate-600">
                      No files attached yet. Upload cover letters, offer letters, or take-home
                      assignments.
                    </div>
                  ) : (
                    bundle.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="bg-white rounded-2xl border border-[#ECE7E4] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#18152B] truncate">
                            {att.file_name}
                          </div>
                          <div className="text-[11px] text-slate-600 flex items-center gap-2">
                            <span>{ATTACHMENT_CATEGORY_LABELS[att.category]}</span>
                            <span>·</span>
                            <span>{formatBytes(att.size_bytes)}</span>
                            <span>·</span>
                            <span>{new Date(att.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {(att.mime_type.startsWith("image/") ||
                            att.mime_type === "application/pdf") && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => void handleDownloadOrPreview(att.id, "preview")}
                            >
                              <Eye className="w-3 h-3" /> Preview
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => void handleDownloadOrPreview(att.id, "download")}
                          >
                            <Download className="w-3 h-3" /> Download
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-600 hover:text-rose-600"
                            aria-label={`Delete ${att.file_name}`}
                            onClick={() =>
                              setPendingEntryDelete({
                                title: `Delete "${att.file_name}"?`,
                                description: `This will permanently delete the attached file "${att.file_name}". This cannot be undone.`,
                                onConfirm: async () => {
                                  await onDeleteAttachment(att.id, bundle.job.id);
                                  await reload(bundle.job.id);
                                },
                              })
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                {/* ACTIVITY TIMELINE */}
                <TabsContent value="activity">
                  <div className="bg-white rounded-2xl border border-[#ECE7E4] p-4">
                    {bundle.activities.length === 0 ? (
                      <p className="text-xs text-slate-600 text-center py-6">
                        No activity recorded yet.
                      </p>
                    ) : (
                      <ol className="space-y-3 border-l-2 border-[#ECE7E4] pl-4 ml-1">
                        {bundle.activities.map((ev) => (
                          <li key={ev.id} className="relative">
                            <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#BE185D] ring-4 ring-white" />
                            <div className="text-xs font-semibold text-[#18152B]">{ev.summary}</div>
                            <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />{" "}
                              {new Date(ev.created_at).toLocaleString()}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      {/* Attachment Preview Modal */}
      <Dialog open={Boolean(previewUrl)} onOpenChange={(next) => !next && setPreviewUrl(null)}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-4xl max-h-[90dvh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base truncate">{previewUrl?.name}</DialogTitle>
            <DialogDescription>
              Private signed preview link (expires in 2 minutes).
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-[420px] overflow-auto bg-slate-50 rounded-xl border border-[#ECE7E4] flex items-center justify-center">
            {previewUrl?.mime.startsWith("image/") ? (
              <img
                src={previewUrl.url}
                alt={previewUrl.name}
                className="max-h-[68vh] object-contain"
              />
            ) : previewUrl ? (
              <iframe
                src={previewUrl.url}
                title={previewUrl.name}
                sandbox=""
                referrerPolicy="no-referrer"
                className="w-full h-[68vh] rounded-xl"
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      {/* Permanent Delete Confirmation */}
      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm">
          <DialogHeader>
            <DialogTitle>Permanently delete this job?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{bundle?.job.title}</strong> at{" "}
              <strong>{bundle?.job.company}</strong>, along with its contacts, interview rounds,
              offer notes, resume snapshots, and uploaded attachments. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Entry Delete Confirmation (Contacts, Interviews, Attachments) */}
      <Dialog
        open={Boolean(pendingEntryDelete)}
        onOpenChange={(next) => {
          if (!next && !deletingEntry) setPendingEntryDelete(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm">
          <DialogHeader>
            <DialogTitle>{pendingEntryDelete?.title}</DialogTitle>
            <DialogDescription>{pendingEntryDelete?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingEntryDelete(null)}
              disabled={deletingEntry}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmEntryDelete}
              disabled={deletingEntry}
            >
              {deletingEntry ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
