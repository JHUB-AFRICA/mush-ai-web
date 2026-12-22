"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileCode2,
  FileText,
  Mail,
  PenLine,
  Save,
  Send,
  Trash2,
  UploadCloud,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { formatNumber } from "@/lib/format";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type { ServerPagination } from "@/lib/admin/pagination";
import { adminNewsletterCampaignSchema } from "@/lib/schemas";
import type {
  AdminNewsletterCampaign,
  AdminView,
  SubscriberStatus,
} from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { useServerPagination } from "./useServerPagination";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Pagination,
  Pill,
  SectionTitle,
  Select,
  StatCard,
  Tooltip,
} from "./ui";
import { useLiveNow } from "./useLiveNow";

type ComposerMode = "compose" | "upload";
type AudienceMode = "active" | "selected" | "test";
type NewsletterTab = "all" | "drafts" | "sent";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
}

function isDraftCampaign(item: AdminNewsletterCampaign): boolean {
  return item.status === "draft" || item.deliveryMode === "draft";
}

export default function NewsletterView({
  data,
  serverPagination,
}: {
  data: AdminView;
  serverPagination?: ServerPagination;
}) {
  const router = useRouter();
  const toast = useAdminToast();
  const { goToPage } = useServerPagination();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | SubscriberStatus>("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [deleteTargets, setDeleteTargets] = useState<string[]>([]);
  const [deleteCampaignCandidate, setDeleteCampaignCandidate] =
    useState<AdminNewsletterCampaign | null>(null);
  const liveNow = useLiveNow(30_000);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [subscriberSearch, setSubscriberSearch] = useState("");
  const [subscriberDropdownOpen, setSubscriberDropdownOpen] = useState(false);
  const [newsletterTab, setNewsletterTab] = useState<NewsletterTab>("all");
  const [viewingNewsletter, setViewingNewsletter] =
    useState<AdminNewsletterCampaign | null>(null);
  const [deletingCampaignId, setDeletingCampaignId] = useState<string | null>(
    null,
  );
  const [updating, startUpdating] = useTransition();

  // Newsletter composer state
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [mode, setMode] = useState<ComposerMode>("compose");
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [audience, setAudience] = useState<AudienceMode>("active");
  const [testEmail, setTestEmail] = useState(data.admin.email);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedTextPreview, setUploadedTextPreview] = useState<string | null>(
    null,
  );
  const [savedDraftFileName, setSavedDraftFileName] = useState<string | null>(
    null,
  );
  const [dragging, setDragging] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!subscriberDropdownOpen) return;
    function handleOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setSubscriberDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [subscriberDropdownOpen]);

  const subscribers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.subscribers
      .filter((entry) => status === "all" || entry.status === status)
      .filter((entry) =>
        needle ? entry.email.toLowerCase().includes(needle) : true,
      )
      .sort((a, b) => {
        const diff = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? diff : -diff;
      });
  }, [data.subscribers, query, status, sortAsc]);

  const active = data.subscribers.filter(
    (entry) => entry.status === "active",
  ).length;
  const unsubscribed = data.subscribers.length - active;

  const campaigns = useMemo(() => data.newsletters ?? [], [data.newsletters]);
  const drafts = useMemo(
    () => campaigns.filter(isDraftCampaign),
    [campaigns],
  );
  const sentCampaigns = useMemo(
    () => campaigns.filter((item) => !isDraftCampaign(item)),
    [campaigns],
  );

  const visibleCampaigns = useMemo(() => {
    if (newsletterTab === "drafts") return drafts;
    if (newsletterTab === "sent") return sentCampaigns;
    return campaigns;
  }, [newsletterTab, drafts, sentCampaigns, campaigns]);

  const validSelectedIds = useMemo(() => {
    const existing = new Set(data.subscribers.map((entry) => entry.id));
    return selectedIds.filter((id) => existing.has(id));
  }, [data.subscribers, selectedIds]);

  const selectedIdSet = useMemo(
    () => new Set(validSelectedIds),
    [validSelectedIds],
  );

  const allVisibleSelected =
    subscribers.length > 0 &&
    subscribers.every((entry) => selectedIdSet.has(entry.id));

  const someVisibleSelected =
    subscribers.some((entry) => selectedIdSet.has(entry.id)) &&
    !allVisibleSelected;

  const pickerSubscribers = useMemo(() => {
    const needle = subscriberSearch.trim().toLowerCase();
    return data.subscribers.filter((entry) =>
      needle ? entry.email.toLowerCase().includes(needle) : true,
    );
  }, [data.subscribers, subscriberSearch]);

  const allSubscribersSelected =
    data.subscribers.length > 0 &&
    validSelectedIds.length === data.subscribers.length;

  const selectedActiveCount = useMemo(
    () =>
      data.subscribers.filter(
        (entry) => selectedIdSet.has(entry.id) && entry.status === "active",
      ).length,
    [data.subscribers, selectedIdSet],
  );

  const selectedUnsubscribedCount =
    validSelectedIds.length - selectedActiveCount;

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAllVisible() {
    const visibleIds = subscribers.map((entry) => entry.id);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  function selectAllSubscribers() {
    setSelectedIds(data.subscribers.map((entry) => entry.id));
  }

  function selectActiveSubscribers() {
    setSelectedIds(
      data.subscribers
        .filter((entry) => entry.status === "active")
        .map((entry) => entry.id),
    );
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  function resetComposer() {
    setEditingDraftId(null);
    setMode("compose");
    setSubject("");
    setPreviewText("");
    setBody("");
    setCtaLabel("");
    setCtaUrl("");
    setAudience("active");
    setTestEmail(data.admin.email);
    setUploadedFile(null);
    setUploadedTextPreview(null);
    setSavedDraftFileName(null);
    setSubscriberDropdownOpen(false);
    setSubscriberSearch("");
    setShowPreview(false);
  }

  function openComposer(initialAudience?: AudienceMode) {
    resetComposer();
    if (initialAudience) {
      setAudience(initialAudience);
    } else if (validSelectedIds.length > 0) {
      setAudience("selected");
    } else {
      setAudience("active");
    }
    setComposerOpen(true);
  }

  function openDraftInComposer(item: AdminNewsletterCampaign) {
    setViewingNewsletter(null);
    setEditingDraftId(isDraftCampaign(item) ? item.id : null);
    setMode(
      item.source === "uploaded" && item.htmlContent ? "upload" : "compose",
    );
    setSubject(item.subject === "Untitled draft" ? "" : item.subject);
    setPreviewText(item.previewText ?? "");
    setBody(item.body ?? "");
    setCtaLabel(item.ctaLabel ?? "");
    setCtaUrl(item.ctaUrl ?? "");
    setAudience(item.audience ?? "active");
    if (item.selectedRecipientIds && item.selectedRecipientIds.length > 0) {
      setSelectedIds(item.selectedRecipientIds);
    }
    setUploadedFile(null);
    setUploadedTextPreview(item.htmlContent ?? null);
    setSavedDraftFileName(item.fileName ?? null);
    setSubscriberDropdownOpen(false);
    setShowPreview(false);
    setComposerOpen(true);
  }

  function mutate(
    id: string,
    payload: { status?: SubscriberStatus; delete?: boolean },
  ) {
    const email =
      data.subscribers.find((entry) => entry.id === id)?.email ?? "Subscriber";
    startUpdating(async () => {
      const response = await fetch(`/api/admin/subscribers/${id}`, {
        method: payload.delete ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload.delete
          ? undefined
          : JSON.stringify({ status: payload.status }),
      });
      if (!response.ok) {
        const resBody = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(resBody?.error ?? "Could not update the subscriber.");
        return;
      }
      setDeleteTargets([]);
      if (payload.delete) {
        setSelectedIds((prev) => prev.filter((item) => item !== id));
        toast.success(`${email} deleted from newsletter subscribers.`);
      } else if (payload.status) {
        toast.success(
          payload.status === "active"
            ? `${email} re-activated.`
            : `${email} unsubscribed.`,
        );
      }
      router.refresh();
    });
  }

  function bulkUpdateStatus(nextStatus: SubscriberStatus) {
    if (validSelectedIds.length === 0) return;
    startUpdating(async () => {
      const response = await fetch("/api/admin/subscribers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: validSelectedIds, status: nextStatus }),
      });
      const resBody = (await response.json().catch(() => null)) as {
        updatedCount?: number;
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(resBody?.error ?? "Could not update selected subscribers.");
        return;
      }
      const count = resBody?.updatedCount ?? validSelectedIds.length;
      toast.success(
        nextStatus === "unsubscribed"
          ? `${count} subscriber${count === 1 ? "" : "s"} unsubscribed.`
          : `${count} subscriber${count === 1 ? "" : "s"} re-activated.`,
      );
      setSelectedIds([]);
      router.refresh();
    });
  }

  function confirmDeleteSubscribers() {
    if (deleteTargets.length === 0) return;
    if (deleteTargets.length === 1) {
      mutate(deleteTargets[0], { delete: true });
      return;
    }

    startUpdating(async () => {
      const response = await fetch("/api/admin/subscribers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: deleteTargets }),
      });
      const resBody = (await response.json().catch(() => null)) as {
        deletedCount?: number;
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(resBody?.error ?? "Could not delete selected subscribers.");
        return;
      }
      const count = resBody?.deletedCount ?? deleteTargets.length;
      const deletedSet = new Set(deleteTargets);
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      setDeleteTargets([]);
      toast.success(
        `${count} subscriber${count === 1 ? "" : "s"} deleted permanently.`,
      );
      router.refresh();
    });
  }

  function deleteNewsletterRecord(item: AdminNewsletterCampaign) {
    setDeletingCampaignId(item.id);
    startUpdating(async () => {
      try {
        const response = await fetch(`/api/admin/newsletter/drafts/${item.id}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          const resBody = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          toast.error(resBody?.error ?? "Could not delete newsletter.");
          return;
        }
        if (viewingNewsletter?.id === item.id) {
          setViewingNewsletter(null);
        }
        toast.success(
          isDraftCampaign(item)
            ? `Draft "${item.subject}" deleted.`
            : `Newsletter "${item.subject}" removed from history.`,
        );
        router.refresh();
      } finally {
        setDeletingCampaignId(null);
      }
    });
  }

  function exportCsv() {
    const rows = [
      ["email", "status", "subscribed_at"],
      ...subscribers.map((entry) => [
        entry.email,
        entry.status,
        entry.createdAt,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartmushroom-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${subscribers.length} subscriber(s) to CSV.`);
  }

  async function handleFileSelect(file: File) {
    const ext = getExtension(file.name);
    const allowed =
      mode === "upload"
        ? [".html", ".htm", ".md", ".txt", ".pdf"]
        : [".pdf"];

    if (!allowed.includes(ext)) {
      toast.error(
        mode === "upload"
          ? "Unsupported file type. Upload .html, .md, .txt, or .pdf."
          : "Only PDF files can be attached in Compose mode.",
      );
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File exceeds 10 MB. Please choose a smaller file.");
      return;
    }

    setUploadedFile(file);
    setSavedDraftFileName(file.name);

    if (!subject.trim()) {
      const derived = stripExtension(file.name);
      if (derived) setSubject(derived);
    }

    if (ext === ".html" || ext === ".htm" || ext === ".md" || ext === ".txt") {
      try {
        const text = await file.text();
        setUploadedTextPreview(text);
      } catch {
        setUploadedTextPreview(null);
      }
    } else {
      setUploadedTextPreview(null);
    }

    toast.success(`Loaded "${file.name}".`);
  }

  function handleFileInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void handleFileSelect(file);
    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFileSelect(file);
  }

  function loadUploadedTextIntoComposer() {
    if (!uploadedTextPreview) return;
    setBody(uploadedTextPreview);
    setUploadedFile(null);
    setUploadedTextPreview(null);
    setSavedDraftFileName(null);
    setMode("compose");
    toast.info("Loaded document into the editor.");
  }

  async function saveDraft() {
    if (
      !subject.trim() &&
      !body.trim() &&
      !uploadedFile &&
      !uploadedTextPreview
    ) {
      toast.error("Add a subject, content, or file before saving a draft.");
      return;
    }

    setSavingDraft(true);
    try {
      const formData = new FormData();
      if (editingDraftId) formData.append("draftId", editingDraftId);
      formData.append("mode", mode);
      formData.append("subject", subject.trim());
      if (previewText.trim()) formData.append("previewText", previewText.trim());
      if (body.trim()) formData.append("body", body.trim());
      if (ctaLabel.trim()) formData.append("ctaLabel", ctaLabel.trim());
      if (ctaUrl.trim()) formData.append("ctaUrl", ctaUrl.trim());
      formData.append("audience", audience);
      if (validSelectedIds.length > 0) {
        formData.append("recipientIds", JSON.stringify(validSelectedIds));
      }
      if (uploadedFile) {
        formData.append("file", uploadedFile);
      } else if (uploadedTextPreview && mode === "upload") {
        formData.append("existingHtmlContent", uploadedTextPreview);
        if (savedDraftFileName) {
          formData.append("existingFileName", savedDraftFileName);
        }
      }

      const response = await fetch("/api/admin/newsletter/drafts", {
        method: "POST",
        body: formData,
      });

      const resBody = (await response.json().catch(() => null)) as {
        draft?: AdminNewsletterCampaign;
        error?: string;
      } | null;

      if (!response.ok || !resBody?.draft) {
        toast.error(resBody?.error ?? "Could not save draft.");
        return;
      }

      const wasUpdate = Boolean(editingDraftId);
      setEditingDraftId(resBody.draft.id);
      toast.success(
        wasUpdate ? "Newsletter draft updated." : "Newsletter saved as draft.",
        "You can view, edit, or send it anytime from the Drafts tab.",
      );
      setNewsletterTab("drafts");
      setComposerOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error while saving draft. Please try again.");
    } finally {
      setSavingDraft(false);
    }
  }

  async function sendNewsletter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = adminNewsletterCampaignSchema.safeParse({
      mode,
      subject,
      previewText: previewText || undefined,
      body: body || undefined,
      htmlContent:
        mode === "upload"
          ? uploadedTextPreview || (uploadedFile ? uploadedFile.name : "")
          : undefined,
      ctaLabel: ctaLabel || undefined,
      ctaUrl: ctaUrl || undefined,
      audience,
      testEmail: testEmail || undefined,
      selectedIds: validSelectedIds,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ?? "Please check your newsletter details.",
      );
      return;
    }

    if (audience === "active" && active === 0) {
      toast.error("There are no active subscribers to send to.");
      return;
    }

    setSending(true);
    try {
      const formData = new FormData();
      if (editingDraftId) formData.append("draftId", editingDraftId);
      formData.append("mode", mode);
      formData.append("subject", subject.trim());
      if (previewText.trim()) formData.append("previewText", previewText.trim());
      if (body.trim()) formData.append("body", body.trim());
      if (ctaLabel.trim()) formData.append("ctaLabel", ctaLabel.trim());
      if (ctaUrl.trim()) formData.append("ctaUrl", ctaUrl.trim());
      formData.append("audience", audience);
      if (audience === "test") formData.append("testEmail", testEmail.trim());
      if (audience === "selected") {
        formData.append("recipientIds", JSON.stringify(validSelectedIds));
      }
      if (uploadedFile) {
        formData.append("file", uploadedFile);
      } else if (uploadedTextPreview && mode === "upload") {
        formData.append("existingHtmlContent", uploadedTextPreview);
        if (savedDraftFileName) {
          formData.append("existingFileName", savedDraftFileName);
        }
      }

      const response = await fetch("/api/admin/newsletter/send", {
        method: "POST",
        body: formData,
      });

      const resBody = (await response.json().catch(() => null)) as {
        deliveredCount?: number;
        failedCount?: number;
        emailSkipped?: boolean;
        error?: string;
      } | null;

      if (!response.ok) {
        toast.error(resBody?.error ?? "Could not send newsletter.");
        return;
      }

      if (resBody?.emailSkipped) {
        toast.warning(
          "Newsletter saved to sent history",
          "Configure SMTP_USER and SMTP_PASS in .env.local to deliver newsletters live to subscriber inboxes.",
        );
      } else if (audience === "test") {
        toast.success(`Test newsletter sent to ${testEmail.trim()}.`);
      } else {
        const expectedTotal =
          audience === "selected" ? validSelectedIds.length : active;
        const delivered = resBody?.deliveredCount ?? expectedTotal;
        const failed = resBody?.failedCount ?? 0;
        toast.success(
          `Newsletter sent to ${delivered} subscriber${delivered === 1 ? "" : "s"}.`,
          failed > 0 ? `${failed} subscriber(s) could not be reached.` : undefined,
        );
      }

      if (audience !== "test") {
        setNewsletterTab("sent");
        setComposerOpen(false);
        resetComposer();
      }
      router.refresh();
    } catch {
      toast.error("Network error while sending newsletter. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const uploadedExt = uploadedFile
    ? getExtension(uploadedFile.name)
    : savedDraftFileName
      ? getExtension(savedDraftFileName)
      : "";
  const isUploadedHtml =
    uploadedExt === ".html" ||
    uploadedExt === ".htm" ||
    Boolean(!uploadedFile && uploadedTextPreview && mode === "upload");
  const isUploadedText = uploadedExt === ".md" || uploadedExt === ".txt";
  const isUploadedPdf = uploadedExt === ".pdf";

  const selectedSubscriberLabel = useMemo(() => {
    if (validSelectedIds.length === 0) return "Choose subscribers...";
    if (validSelectedIds.length === data.subscribers.length) {
      return `All subscribers (${validSelectedIds.length})`;
    }
    if (validSelectedIds.length === 1) {
      const match = data.subscribers.find(
        (entry) => entry.id === validSelectedIds[0],
      );
      return match ? match.email : "1 subscriber selected";
    }
    return `${validSelectedIds.length} subscribers selected`;
  }, [validSelectedIds, data.subscribers]);

  return (
    <>
      <PageHeader
        title="Newsletter"
        description="Compose or upload newsletters, save drafts, broadcast updates to selected or all subscribers, and review past editions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tooltip content="Export filtered subscribers as CSV">
              <Button
                variant="secondary"
                onClick={exportCsv}
                className="cursor-pointer"
              >
                <Download size={15} />
                Export CSV
              </Button>
            </Tooltip>
            <Button
              variant="primary"
              onClick={() => openComposer()}
              className="cursor-pointer"
            >
              <Send size={15} />
              {validSelectedIds.length > 0
                ? `Send to Selected (${validSelectedIds.length})`
                : "Compose Newsletter"}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total subscribers"
          value={formatNumber(data.subscribers.length)}
          hint="All registered newsletter subscribers"
          icon={Mail}
        />
        <StatCard
          label="Active subscribers"
          value={formatNumber(active)}
          hint="Eligible for newsletter dispatches"
          icon={Users}
          tone="forest"
        />
        <StatCard
          label="Saved drafts"
          value={formatNumber(drafts.length)}
          hint="Ready to review or send"
          icon={FileText}
          tone="warning"
        />
        <StatCard
          label="Sent newsletters"
          value={formatNumber(sentCampaigns.length)}
          hint={`${formatNumber(unsubscribed)} unsubscribed subscriber(s)`}
          icon={Send}
          tone="ember"
        />
      </div>

      {/* Drafts & Sent Newsletters Section */}
      <Card className="mt-6 overflow-hidden">
        <SectionTitle
          title="Newsletters (Drafts & Sent)"
          subtitle="View saved drafts, continue editing, or inspect previously sent editions"
          action={
            <div className="inline-flex rounded-xl border border-outline-variant/60 bg-surface-container-low p-1">
              {(
                [
                  { id: "all", label: "All", count: campaigns.length },
                  { id: "drafts", label: "Drafts", count: drafts.length },
                  { id: "sent", label: "Sent", count: sentCampaigns.length },
                ] as { id: NewsletterTab; label: string; count: number }[]
              ).map((tab) => {
                const isTabActive = newsletterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setNewsletterTab(tab.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                      isTabActive
                        ? "bg-primary text-on-primary shadow-xs"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        isTabActive
                          ? "bg-white/20 text-on-primary"
                          : "bg-surface-container-high text-on-surface"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          }
        />

        {visibleCampaigns.length === 0 ? (
          <EmptyState
            icon={newsletterTab === "drafts" ? FileText : Send}
            title={
              newsletterTab === "drafts"
                ? "No saved drafts yet"
                : newsletterTab === "sent"
                  ? "No sent newsletters yet"
                  : "No newsletters yet"
            }
            description="Click Compose Newsletter above to write or upload an edition and save it as a draft or send it."
          />
        ) : (
          <div className="divide-y divide-outline-variant/40">
            {visibleCampaigns.map((item) => {
              const draft = isDraftCampaign(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-container-low/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-sm text-on-surface">
                        {item.subject}
                      </p>
                      <Pill
                        tone={
                          draft
                            ? "warning"
                            : item.deliveryMode === "live"
                              ? "forest"
                              : item.deliveryMode === "test"
                                ? "neutral"
                                : "ember"
                        }
                      >
                        {draft
                          ? "Draft"
                          : item.deliveryMode === "live"
                            ? "Sent"
                            : item.deliveryMode === "test"
                              ? "Test"
                              : "Logged"}
                      </Pill>
                    </div>
                    <p className="mt-0.5 text-xs text-on-surface-variant">
                      {item.source === "uploaded" && item.fileName
                        ? `Uploaded file: ${item.fileName}`
                        : "Composed in editor"}{" "}
                      · {draft ? "Saved" : "Sent"} by {item.sentBy} ·{" "}
                      {formatDateTime(item.updatedAt ?? item.sentAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="mr-2 text-right text-xs text-outline">
                      {draft ? (
                        <p className="font-medium text-on-surface-variant">
                          {item.audience === "selected"
                            ? `${item.selectedRecipientIds?.length ?? 0} selected`
                            : `${item.recipientCount} subscriber(s)`}
                        </p>
                      ) : (
                        <>
                          <p className="font-semibold text-on-surface">
                            {item.deliveryMode === "logged"
                              ? `${item.recipientCount} queued`
                              : `${item.deliveredCount} / ${item.recipientCount} delivered`}
                          </p>
                          {item.failedCount > 0 ? (
                            <p className="text-secondary">
                              {item.failedCount} failed
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>

                    <Tooltip content="View newsletter">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setViewingNewsletter(item)}
                        className="cursor-pointer"
                      >
                        <Eye size={14} />
                        View
                      </Button>
                    </Tooltip>

                    {draft ? (
                      <Tooltip content="Continue editing & send draft">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => openDraftInComposer(item)}
                          className="cursor-pointer"
                        >
                          <PenLine size={14} />
                          Edit
                        </Button>
                      </Tooltip>
                    ) : null}

                    <Tooltip
                      content={draft ? "Delete draft" : "Delete from history"}
                    >
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={draft ? "Delete draft" : "Delete newsletter"}
                        disabled={updating && deletingCampaignId === item.id}
                        onClick={() => setDeleteCampaignCandidate(item)}
                        className="cursor-pointer text-secondary hover:bg-secondary/10"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="mt-6">
        <FilterCard
          title="Filters"
          subtitle="Refine subscriber list"
          sortAsc={sortAsc}
          onToggleSort={() => setSortAsc(!sortAsc)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="relative">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search subscriber by email address..."
                />
              </div>
              <p className="mt-1 text-label-sm text-outline">
                Search newsletter subscribers by email address.
              </p>
            </div>

            <div>
              <div className="relative">
                <Select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "all" | SubscriberStatus)
                  }
                >
                  <option value="all">All Subscribers</option>
                  <option value="active">Active Subscribers</option>
                  <option value="unsubscribed">Unsubscribed Subscribers</option>
                </Select>
              </div>
              <p className="mt-1 text-label-sm text-outline">
                Filter by subscription status.
              </p>
            </div>
          </div>
        </FilterCard>
      </div>

      {/* Bulk Subscriber Selection Action Bar (Table Only) */}
      {validSelectedIds.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary-fixed/40 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <span className="font-semibold text-primary">
              {validSelectedIds.length} of {data.subscribers.length} subscriber
              {validSelectedIds.length === 1 ? "" : "s"} selected
            </span>
            {!allSubscribersSelected ? (
              <button
                type="button"
                onClick={selectAllSubscribers}
                className="cursor-pointer text-xs font-semibold text-primary underline underline-offset-2 hover:opacity-80"
              >
                Select all ({data.subscribers.length})
              </button>
            ) : null}
            <button
              type="button"
              onClick={clearSelection}
              className="cursor-pointer text-xs font-medium text-on-surface-variant hover:text-on-surface"
            >
              Clear selection
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={updating}
              onClick={() => openComposer("selected")}
              className="cursor-pointer"
            >
              <Send size={14} />
              Send Newsletter ({validSelectedIds.length})
            </Button>
            {selectedActiveCount > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={updating}
                onClick={() => bulkUpdateStatus("unsubscribed")}
                className="cursor-pointer"
              >
                <UserMinus size={14} />
                Unsubscribe ({selectedActiveCount})
              </Button>
            ) : null}
            {selectedUnsubscribedCount > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={updating}
                onClick={() => bulkUpdateStatus("active")}
                className="cursor-pointer"
              >
                <UserCheck size={14} />
                Re-activate ({selectedUnsubscribedCount})
              </Button>
            ) : null}
            <button
              type="button"
              disabled={updating}
              onClick={() => setDeleteTargets(validSelectedIds)}
              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-secondary/35 bg-surface-container-lowest px-3 font-label-md text-label-sm text-secondary shadow-2xs transition-all hover:border-secondary/60 hover:bg-secondary/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={14} />
              Delete ({validSelectedIds.length})
            </button>
          </div>
        </div>
      ) : null}

      {/* Structured Subscribers Table or Floating Grid */}
      {subscribers.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
          <EmptyState
            icon={Mail}
            title="No subscribers found"
            description="Try a different email or status filter."
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_2px_10px_rgba(5,45,22,0.04)]">
          <div className="admin-sticky-table">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="border-b border-outline-variant/60 bg-surface-container-low text-label-sm font-semibold uppercase tracking-wider text-outline">
                <tr>
                  <th className="w-12 px-5 py-3">
                    <Tooltip
                      content={
                        allVisibleSelected
                          ? "Deselect all visible subscribers"
                          : "Select all visible subscribers"
                      }
                    >
                      <input
                        type="checkbox"
                        aria-label="Select all visible subscribers"
                        checked={allVisibleSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someVisibleSelected;
                        }}
                        onChange={toggleAllVisible}
                        className="size-4 cursor-pointer rounded border-outline-variant accent-primary"
                      />
                    </Tooltip>
                  </th>
                  <th className="px-5 py-3">SUBSCRIBER EMAIL</th>
                  <th className="px-5 py-3">STATUS</th>
                  <th className="px-5 py-3">JOINED</th>
                  <th className="px-5 py-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {subscribers.map((entry) => {
                  const isSelected = selectedIdSet.has(entry.id);
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => toggleOne(entry.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary-fixed/25 hover:bg-primary-fixed/35"
                          : "hover:bg-surface-container-low/60"
                      }`}
                    >
                      <td
                        className="w-12 px-5 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${entry.email}`}
                          checked={isSelected}
                          onChange={() => toggleOne(entry.id)}
                          className="size-4 cursor-pointer rounded border-outline-variant accent-primary"
                        />
                      </td>
                      <td className="px-5 py-3.5 font-label-md font-semibold text-on-surface">
                        {entry.email}
                      </td>
                      <td className="px-5 py-3.5">
                        <Pill
                          tone={entry.status === "active" ? "forest" : "neutral"}
                        >
                          {entry.status}
                        </Pill>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-on-surface-variant">
                        {relativeDate(entry.createdAt, liveNow ?? undefined)}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={updating}
                            onClick={() =>
                              mutate(entry.id, {
                                status:
                                  entry.status === "active"
                                    ? "unsubscribed"
                                    : "active",
                              })
                            }
                            className="cursor-pointer"
                          >
                            {entry.status === "active"
                              ? "Unsubscribe"
                              : "Re-activate"}
                          </Button>
                          <Tooltip content={`Delete ${entry.email}`}>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Delete ${entry.email}`}
                              disabled={updating}
                              onClick={() => setDeleteTargets([entry.id])}
                              className="cursor-pointer text-secondary hover:bg-secondary/10"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {serverPagination ? (
            <Pagination
              page={serverPagination.page}
              pageSize={serverPagination.pageSize}
              totalItems={serverPagination.totalItems}
              onPageChange={goToPage}
              itemLabel="subscribers"
            />
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subscribers.map((subscriber) => (
              <div
                key={subscriber.id}
                className="flex flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-semibold text-sm text-on-surface">
                    {subscriber.email}
                  </p>
                  <Pill tone={subscriber.status === "active" ? "forest" : "neutral"}>
                    {subscriber.status}
                  </Pill>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-outline-variant/40 pt-3 text-xs text-outline">
                  <span>{relativeDate(subscriber.createdAt, liveNow ?? undefined)}</span>
                  <button
                    type="button"
                    onClick={() => setDeleteTargets([subscriber.id])}
                    className="cursor-pointer font-semibold text-secondary hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
          {serverPagination && serverPagination.totalPages > 1 ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
              <Pagination
                page={serverPagination.page}
                pageSize={serverPagination.pageSize}
                totalItems={serverPagination.totalItems}
                onPageChange={goToPage}
                itemLabel="subscribers"
              />
            </div>
          ) : null}
        </>
      )}

      {/* View Draft / Sent Newsletter Modal */}
      <Modal
        open={Boolean(viewingNewsletter)}
        onClose={() => setViewingNewsletter(null)}
        title={
          viewingNewsletter
            ? isDraftCampaign(viewingNewsletter)
              ? "Draft Newsletter"
              : "Sent Newsletter"
            : "Newsletter"
        }
        width="max-w-3xl"
      >
        {viewingNewsletter ? (
          <div className="space-y-4">
            {/* Metadata Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 px-4 py-3 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill
                    tone={
                      isDraftCampaign(viewingNewsletter)
                        ? "warning"
                        : viewingNewsletter.deliveryMode === "live"
                          ? "forest"
                          : viewingNewsletter.deliveryMode === "test"
                            ? "neutral"
                            : "ember"
                    }
                  >
                    {isDraftCampaign(viewingNewsletter)
                      ? "Draft"
                      : viewingNewsletter.deliveryMode === "live"
                        ? "Sent"
                        : viewingNewsletter.deliveryMode === "test"
                          ? "Test"
                          : "Logged"}
                  </Pill>
                  <span className="font-semibold text-on-surface">
                    {viewingNewsletter.subject}
                  </span>
                </div>
                {viewingNewsletter.previewText ? (
                  <p className="text-on-surface-variant">
                    Preview: {viewingNewsletter.previewText}
                  </p>
                ) : null}
                <p className="text-outline">
                  {isDraftCampaign(viewingNewsletter) ? "Saved" : "Sent"} by{" "}
                  {viewingNewsletter.sentBy} ·{" "}
                  {formatDateTime(
                    viewingNewsletter.updatedAt ?? viewingNewsletter.sentAt,
                  )}
                </p>
              </div>

              <div className="text-right">
                <p className="font-semibold text-on-surface">
                  {isDraftCampaign(viewingNewsletter)
                    ? `${viewingNewsletter.recipientCount} target recipient(s)`
                    : `${viewingNewsletter.deliveredCount} / ${viewingNewsletter.recipientCount} delivered`}
                </p>
                <p className="text-outline">
                  {viewingNewsletter.source === "uploaded" &&
                  viewingNewsletter.fileName
                    ? `File: ${viewingNewsletter.fileName}`
                    : "Composed in editor"}
                </p>
              </div>
            </div>

            {/* Rendered Content Preview */}
            {viewingNewsletter.htmlContent ? (
              <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-white">
                <iframe
                  title="Saved HTML Newsletter Preview"
                  sandbox=""
                  srcDoc={viewingNewsletter.htmlContent}
                  className="h-[420px] w-full bg-white"
                />
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-white shadow-xs">
                <div className="bg-primary px-6 py-5 text-on-primary">
                  <p className="text-label-sm font-semibold uppercase tracking-widest text-primary-fixed">
                    {data.settings.storeName} Newsletter
                  </p>
                  <h3 className="mt-1 font-headline text-xl font-bold">
                    {viewingNewsletter.subject}
                  </h3>
                </div>
                <div className="space-y-3 p-6 text-sm leading-relaxed text-on-surface">
                  {viewingNewsletter.body ? (
                    viewingNewsletter.body
                      .split(/\n{2,}/)
                      .map((paragraph, index) => (
                        <p key={index} className="whitespace-pre-line">
                          {paragraph}
                        </p>
                      ))
                  ) : (
                    <p className="italic text-outline">
                      No body text was recorded for this newsletter.
                    </p>
                  )}

                  {viewingNewsletter.fileName ? (
                    <div className="flex items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-xs">
                      <FileText size={16} className="shrink-0 text-primary" />
                      <span>
                        <strong>Attached / Source File:</strong>{" "}
                        {viewingNewsletter.fileName}
                      </span>
                    </div>
                  ) : null}

                  {viewingNewsletter.ctaLabel && viewingNewsletter.ctaUrl ? (
                    <div className="pt-2">
                      <a
                        href={viewingNewsletter.ctaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary"
                      >
                        {viewingNewsletter.ctaLabel}
                      </a>
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => setViewingNewsletter(null)}
                className="cursor-pointer"
              >
                Close
              </Button>
              {isDraftCampaign(viewingNewsletter) ? (
                <Button
                  variant="primary"
                  onClick={() => openDraftInComposer(viewingNewsletter)}
                  className="cursor-pointer"
                >
                  <PenLine size={14} />
                  Edit & Send Draft
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => openDraftInComposer(viewingNewsletter)}
                  className="cursor-pointer"
                >
                  <PenLine size={14} />
                  Reuse in Composer
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Compose / Upload Newsletter Modal */}
      <Modal
        open={composerOpen}
        onClose={() => {
          if (!sending && !savingDraft) setComposerOpen(false);
        }}
        title={
          editingDraftId
            ? "Edit Draft Newsletter"
            : "Compose & Send Newsletter"
        }
        width="max-w-3xl"
      >
        <form onSubmit={sendNewsletter} className="space-y-5">
          {/* Mode Tabs + Preview Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 pb-4">
            <div className="inline-flex rounded-xl border border-outline-variant/60 bg-surface-container-low p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("compose");
                  setUploadedFile(null);
                  setUploadedTextPreview(null);
                  setSavedDraftFileName(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  mode === "compose"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <PenLine size={14} />
                Write Newsletter
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("upload");
                  setUploadedFile(null);
                  setUploadedTextPreview(null);
                  setSavedDraftFileName(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  mode === "upload"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <UploadCloud size={14} />
                Upload Newsletter
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowPreview((v) => !v)}
              className="cursor-pointer"
            >
              <Eye size={14} />
              {showPreview ? "Back to Editor" : "Preview Email"}
            </Button>
          </div>

          {showPreview ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/50 px-4 py-3 text-xs text-on-surface-variant">
                <p>
                  <strong className="text-on-surface">Subject:</strong>{" "}
                  {subject.trim() || "(No subject yet)"}
                </p>
                {previewText.trim() ? (
                  <p className="mt-0.5">
                    <strong className="text-on-surface">Preview line:</strong>{" "}
                    {previewText.trim()}
                  </p>
                ) : null}
              </div>

              {mode === "upload" && isUploadedHtml && uploadedTextPreview ? (
                <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-white">
                  <iframe
                    title="Uploaded HTML Newsletter Preview"
                    sandbox=""
                    srcDoc={uploadedTextPreview}
                    className="h-[420px] w-full bg-white"
                  />
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-white shadow-xs">
                  <div className="bg-primary px-6 py-5 text-on-primary">
                    <p className="text-label-sm font-semibold uppercase tracking-widest text-primary-fixed">
                      {data.settings.storeName} Newsletter
                    </p>
                    <h3 className="mt-1 font-headline text-xl font-bold">
                      {subject.trim() || "Your Newsletter Headline"}
                    </h3>
                  </div>
                  <div className="space-y-3 p-6 text-sm leading-relaxed text-on-surface">
                    {(mode === "upload" && isUploadedText && uploadedTextPreview
                      ? uploadedTextPreview
                      : body.trim() ||
                        (isUploadedPdf && (uploadedFile || savedDraftFileName)
                          ? `Please find our latest ${data.settings.storeName} newsletter attached as a PDF (${uploadedFile?.name ?? savedDraftFileName}).`
                          : "Start typing your newsletter content to see how it looks here.")
                    )
                      .split(/\n{2,}/)
                      .map((paragraph, index) => (
                        <p key={index} className="whitespace-pre-line">
                          {paragraph}
                        </p>
                      ))}

                    {uploadedFile && isUploadedPdf ? (
                      <div className="flex items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-xs">
                        <FileText size={16} className="shrink-0 text-primary" />
                        <span>
                          <strong>Attached PDF:</strong> {uploadedFile.name} (
                          {formatFileSize(uploadedFile.size)})
                        </span>
                      </div>
                    ) : null}

                    {ctaLabel.trim() && ctaUrl.trim() ? (
                      <div className="pt-2">
                        <span className="inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary">
                          {ctaLabel.trim()}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Subject & Preview Line */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="nl-subject">Subject line *</Label>
                  <Input
                    id="nl-subject"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Fresh Harvest Update & Seasonal Grow Kit Offers"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="nl-preview">Preview text (optional)</Label>
                  <Input
                    id="nl-preview"
                    value={previewText}
                    onChange={(e) => setPreviewText(e.target.value)}
                    placeholder="Short summary shown next to the subject in subscribers' inboxes"
                  />
                </div>
              </div>

              {mode === "upload" ? (
                <div className="space-y-4">
                  {/* Drag & Drop Newsletter Upload */}
                  <div>
                    <Label>Upload newsletter file *</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".html,.htm,.md,.txt,.pdf"
                      onChange={handleFileInputChange}
                      className="hidden"
                    />

                    {uploadedFile || uploadedTextPreview ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary-fixed/35 p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-on-primary">
                            {isUploadedHtml ? (
                              <FileCode2 size={18} />
                            ) : (
                              <FileText size={18} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-on-surface">
                              {uploadedFile?.name ??
                                savedDraftFileName ??
                                "Saved HTML newsletter"}
                            </p>
                            <p className="text-xs text-on-surface-variant">
                              {uploadedFile
                                ? `${formatFileSize(uploadedFile.size)} · `
                                : "Loaded from draft · "}
                              {isUploadedHtml
                                ? "Sent as HTML newsletter"
                                : isUploadedPdf
                                  ? "Sent as PDF attachment with branded cover email"
                                  : "Formatted into branded newsletter email"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isUploadedText ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={loadUploadedTextIntoComposer}
                              className="cursor-pointer"
                            >
                              Edit text
                            </Button>
                          ) : null}
                          <Tooltip content="Remove uploaded file">
                            <button
                              type="button"
                              aria-label="Remove uploaded file"
                              onClick={() => {
                                setUploadedFile(null);
                                setUploadedTextPreview(null);
                                setSavedDraftFileName(null);
                              }}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-outline hover:bg-secondary/10 hover:text-secondary"
                            >
                              <X size={15} />
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                          dragging
                            ? "border-primary bg-primary-fixed/30"
                            : "border-outline-variant/80 bg-surface-container-low/50 hover:border-primary/60 hover:bg-surface-container-low"
                        }`}
                      >
                        <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-primary-fixed text-primary">
                          <UploadCloud size={22} />
                        </span>
                        <p className="text-sm font-semibold text-on-surface">
                          Drop your newsletter file here, or click to browse
                        </p>
                        <p className="mt-1 text-xs text-outline">
                          Supports HTML (.html), PDF (.pdf), Markdown (.md), or Text (.txt) up to 10 MB
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Optional Cover Note when uploading PDF */}
                  {isUploadedPdf ? (
                    <div>
                      <Label htmlFor="nl-pdf-note">
                        Cover email message (optional)
                      </Label>
                      <textarea
                        id="nl-pdf-note"
                        rows={4}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        placeholder="Add a brief introduction to accompany your attached PDF newsletter..."
                        className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Written Newsletter Body */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="nl-body"
                        className="text-label-md text-on-surface-variant"
                      >
                        Newsletter content *
                      </label>
                      <span className="text-[11px] text-outline">
                        Supports # headings and - bullet points
                      </span>
                    </div>
                    <textarea
                      id="nl-body"
                      rows={8}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder={`Hello SmartMushroom community,\n\n## What's new at the farm\n- Fresh Grade-A button mushroom harvests every Tuesday & Friday\n- New Jambo101 oyster spawn batches ready for dispatch\n\nThank you for growing with us!`}
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3.5 text-body-sm leading-relaxed text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Optional PDF Attachment in Compose mode */}
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handleFileInputChange}
                      className="hidden"
                    />
                    {uploadedFile ? (
                      <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low px-3.5 py-2.5 text-xs">
                        <span className="flex items-center gap-2 font-medium text-on-surface">
                          <CheckCircle2 size={14} className="text-primary" />
                          Attached PDF: {uploadedFile.name} (
                          {formatFileSize(uploadedFile.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadedFile(null);
                            setSavedDraftFileName(null);
                          }}
                          className="cursor-pointer font-semibold text-secondary hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                      >
                        <UploadCloud size={14} />
                        Attach an optional PDF brochure or edition
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Optional CTA Button */}
              {!(mode === "upload" && isUploadedHtml) ? (
                <div className="grid gap-3 rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="nl-cta-label">Button label (optional)</Label>
                    <Input
                      id="nl-cta-label"
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="e.g. Shop Fresh Mushrooms"
                    />
                  </div>
                  <div>
                    <Label htmlFor="nl-cta-url">Button link (optional)</Label>
                    <Input
                      id="nl-cta-url"
                      value={ctaUrl}
                      onChange={(e) => setCtaUrl(e.target.value)}
                      placeholder="https://smartmushroom.co.ke/shop"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Audience Selector + Subscriber Dropdown */}
          <div className="space-y-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-outline">
                Recipients
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAudience("active");
                    setSubscriberDropdownOpen(false);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    audience === "active"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                  }`}
                >
                  All Active Subscribers ({active})
                </button>
                <button
                  type="button"
                  onClick={() => setAudience("selected")}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    audience === "selected"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                  }`}
                >
                  Select Subscribers ({validSelectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudience("test");
                    setSubscriberDropdownOpen(false);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    audience === "test"
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                  }`}
                >
                  Send Test Email
                </button>
              </div>
            </div>

            {audience === "test" ? (
              <div>
                <Label htmlFor="nl-test-email">Test recipient email</Label>
                <Input
                  id="nl-test-email"
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="you@example.com"
                />
                <p className="mt-1 text-xs text-outline">
                  Sends a private preview copy to this address so you can verify formatting and links before broadcasting.
                </p>
              </div>
            ) : audience === "selected" ? (
              <div ref={dropdownRef} className="relative">
                <Label>Subscribers dropdown</Label>
                <button
                  type="button"
                  onClick={() => setSubscriberDropdownOpen((open) => !open)}
                  aria-expanded={subscriberDropdownOpen}
                  className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-left text-body-sm text-on-surface transition-all hover:border-primary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <span className="truncate font-medium">
                    {selectedSubscriberLabel}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-outline transition-transform ${
                      subscriberDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {subscriberDropdownOpen ? (
                  <div className="mt-2 overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-lowest shadow-[0_12px_32px_rgba(5,45,22,0.12)]">
                    <div className="space-y-2 border-b border-outline-variant/50 bg-surface-container-low/50 p-3">
                      <Input
                        value={subscriberSearch}
                        onChange={(e) => setSubscriberSearch(e.target.value)}
                        placeholder="Search subscriber email..."
                        className="h-9"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={
                              allSubscribersSelected
                                ? clearSelection
                                : selectAllSubscribers
                            }
                            className="cursor-pointer font-semibold text-primary hover:underline"
                          >
                            {allSubscribersSelected
                              ? "Deselect all"
                              : `Select all (${data.subscribers.length})`}
                          </button>
                          <span className="text-outline">·</span>
                          <button
                            type="button"
                            onClick={selectActiveSubscribers}
                            className="cursor-pointer font-medium text-on-surface-variant hover:text-primary"
                          >
                            Active only ({active})
                          </button>
                          {validSelectedIds.length > 0 ? (
                            <>
                              <span className="text-outline">·</span>
                              <button
                                type="button"
                                onClick={clearSelection}
                                className="cursor-pointer font-medium text-outline hover:text-secondary"
                              >
                                Clear
                              </button>
                            </>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSubscriberDropdownOpen(false)}
                          className="cursor-pointer rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary"
                        >
                          Done
                        </button>
                      </div>
                    </div>

                    <div className="max-h-48 overflow-y-auto divide-y divide-outline-variant/40">
                      {pickerSubscribers.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-outline">
                          No subscribers match your search.
                        </p>
                      ) : (
                        pickerSubscribers.map((entry) => {
                          const checked = selectedIdSet.has(entry.id);
                          return (
                            <label
                              key={entry.id}
                              className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                                checked
                                  ? "bg-primary-fixed/25"
                                  : "hover:bg-surface-container-low/60"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleOne(entry.id)}
                                  className="size-4 shrink-0 cursor-pointer rounded border-outline-variant accent-primary"
                                />
                                <span className="truncate font-medium text-on-surface">
                                  {entry.email}
                                </span>
                              </span>
                              <Pill
                                tone={
                                  entry.status === "active"
                                    ? "forest"
                                    : "neutral"
                                }
                              >
                                {entry.status}
                              </Pill>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                This newsletter will be sent individually to{" "}
                <strong className="text-on-surface">
                  {active} active subscriber{active === 1 ? "" : "s"}
                </strong>{" "}
                (unsubscribed subscribers are automatically excluded).
              </p>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={sending || savingDraft}
              onClick={saveDraft}
              className="cursor-pointer"
            >
              <Save size={15} />
              {savingDraft
                ? "Saving…"
                : editingDraftId
                  ? "Update Draft"
                  : "Save as Draft"}
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={sending || savingDraft}
                onClick={() => setComposerOpen(false)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={
                  sending ||
                  savingDraft ||
                  (audience === "active" && active === 0) ||
                  (audience === "selected" && validSelectedIds.length === 0)
                }
                className="cursor-pointer"
              >
                <Send size={15} />
                {sending
                  ? "Sending…"
                  : audience === "test"
                    ? "Send Test Email"
                    : audience === "selected"
                      ? `Send to ${validSelectedIds.length} Selected`
                      : `Send to ${active} Subscriber${active === 1 ? "" : "s"}`}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Subscriber(s) Confirmation Modal */}
      <Modal
        open={deleteTargets.length > 0}
        onClose={() => setDeleteTargets([])}
        title={
          deleteTargets.length > 1
            ? `Delete ${deleteTargets.length} Subscribers`
            : "Delete Subscriber"
        }
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-body-sm text-on-surface-variant">
            {deleteTargets.length > 1
              ? `Are you sure you want to permanently delete ${deleteTargets.length} selected subscribers from your newsletter list?`
              : "Are you sure you want to permanently delete this subscriber from your newsletter list?"}
          </p>
          <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
            <Button
              variant="ghost"
              onClick={() => setDeleteTargets([])}
              disabled={updating}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={updating}
              onClick={confirmDeleteSubscribers}
              className="cursor-pointer"
            >
              {updating
                ? "Deleting…"
                : deleteTargets.length > 1
                  ? `Delete ${deleteTargets.length} Subscribers`
                  : "Delete Subscriber"}
            </Button>
          </div>
        </div>
      </Modal>
      {/* Delete Newsletter Draft / History Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteCampaignCandidate)}
        onClose={() => setDeleteCampaignCandidate(null)}
        onConfirm={() => {
          if (deleteCampaignCandidate) {
            deleteNewsletterRecord(deleteCampaignCandidate);
            setDeleteCampaignCandidate(null);
          }
        }}
        title={
          deleteCampaignCandidate?.status === "draft" ||
          deleteCampaignCandidate?.deliveryMode === "draft"
            ? "Delete Newsletter Draft"
            : "Delete Newsletter Record"
        }
        description={
          deleteCampaignCandidate ? (
            <>
              Are you sure you want to permanently delete{" "}
              <strong className="text-on-surface">
                &quot;{deleteCampaignCandidate.subject}&quot;
              </strong>
              ? This action cannot be undone.
            </>
          ) : null
        }
        confirmLabel={updating ? "Deleting…" : "Yes, Delete"}
        busy={updating}
      />
    </>
  );
}
