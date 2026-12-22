"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  History,
  Mail,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Trash2,
} from "lucide-react";
import { formatDateTime, relativeDate } from "@/lib/admin/format";
import type {
  AdminView,
  OutgoingMessageTemplate,
  OutgoingTemplateCategory,
  OutgoingTemplateId,
} from "@/lib/admin/types";
import {
  buildMetaManagerCopy,
  buildSampleVariables,
  renderTemplateString,
} from "@/lib/message-templates";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  Select,
} from "./ui";
import { useLiveNow } from "./useLiveNow";

const CATEGORY_LABELS: Record<OutgoingTemplateCategory, string> = {
  orders: "Orders",
  lifecycle: "Follow-ups",
  engagement: "Website & Newsletter",
  internal: "Team Alerts",
};

function renderWhatsAppBold(text: string) {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <strong key={i} className="font-semibold text-[#111b21]">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function MessagesView({ data }: { data: AdminView }) {
  const router = useRouter();
  const toast = useAdminToast();
  const liveNow = useLiveNow(30_000);

  const [mainTab, setMainTab] = useState<"templates" | "history">("templates");
  const [selectedId, setSelectedId] = useState<OutgoingTemplateId>(
    data.messageTemplates[0]?.id ?? "order_confirmation",
  );
  const [channelTab, setChannelTab] = useState<"email" | "whatsapp">("email");
  const [showInsertPicker, setShowInsertPicker] = useState(false);
  const [showMoreEmail, setShowMoreEmail] = useState(false);
  const [showAdvancedWa, setShowAdvancedWa] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, OutgoingMessageTemplate>>({});
  const [saving, startSaving] = useTransition();

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testEmail, setTestEmail] = useState(data.admin.email || "");
  const [testPhone, setTestPhone] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  const [logChannelFilter, setLogChannelFilter] = useState<"all" | "email" | "whatsapp">("all");

  const savedTemplate =
    data.messageTemplates.find((t) => t.id === selectedId) ??
    data.messageTemplates[0];

  const activeTemplate: OutgoingMessageTemplate | undefined = savedTemplate
    ? drafts[savedTemplate.id] ?? savedTemplate
    : undefined;

  const isDirty = Boolean(savedTemplate && drafts[savedTemplate.id]);

  const filteredLogs = useMemo(() => {
    return (data.outgoingLogs ?? []).filter((log) => {
      if (logChannelFilter !== "all" && log.channel !== logChannelFilter) return false;
      return true;
    });
  }, [data.outgoingLogs, logChannelFilter]);

  function updateDraft(updater: (current: OutgoingMessageTemplate) => OutgoingMessageTemplate) {
    if (!activeTemplate) return;
    setDrafts((prev) => ({
      ...prev,
      [activeTemplate.id]: updater(structuredClone(prev[activeTemplate.id] ?? activeTemplate)),
    }));
  }

  function selectTemplate(template: OutgoingMessageTemplate) {
    setSelectedId(template.id);
    setShowInsertPicker(false);
    setShowMoreEmail(false);
    setShowAdvancedWa(false);
    if (channelTab === "whatsapp" && !template.whatsapp.supported) {
      setChannelTab("email");
    }
  }

  function insertPlaceholder(variableKey: string, label: string) {
    const token = `{{${variableKey}}}`;
    if (!activeTemplate) return;
    if (channelTab === "email") {
      updateDraft((draft) => {
        draft.email.body = draft.email.body
          ? `${draft.email.body}${draft.email.body.endsWith(" ") || draft.email.body.endsWith("\n") ? "" : " "}${token}`
          : token;
        return draft;
      });
    } else if (activeTemplate.whatsapp.supported) {
      updateDraft((draft) => {
        draft.whatsapp.fallbackBody = draft.whatsapp.fallbackBody
          ? `${draft.whatsapp.fallbackBody}${draft.whatsapp.fallbackBody.endsWith(" ") || draft.whatsapp.fallbackBody.endsWith("\n") ? "" : " "}${token}`
          : token;
        return draft;
      });
    }
    toast.info(`Added "${label}" to message`);
  }

  function handleSave() {
    if (!activeTemplate) return;
    startSaving(async () => {
      const response = await fetch(`/api/admin/templates/${activeTemplate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: activeTemplate.email,
          whatsapp: activeTemplate.whatsapp,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not save changes.");
        return;
      }
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[activeTemplate.id];
        return next;
      });
      toast.success(`Saved "${activeTemplate.name}".`);
      router.refresh();
    });
  }

  function handleReset() {
    if (!activeTemplate) return;
    startSaving(async () => {
      const response = await fetch(`/api/admin/templates/${activeTemplate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      if (!response.ok) {
        toast.error("Could not reset message.");
        return;
      }
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[activeTemplate.id];
        return next;
      });
      toast.success(`Restored default message for "${activeTemplate.name}".`);
      router.refresh();
    });
  }

  async function handleSendTest() {
    if (!activeTemplate) return;
    if (!testEmail.trim() && !testPhone.trim()) {
      toast.error("Enter an email address or WhatsApp number to send a test.");
      return;
    }
    setSendingTest(true);
    try {
      if (isDirty) {
        await fetch(`/api/admin/templates/${activeTemplate.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: activeTemplate.email,
            whatsapp: activeTemplate.whatsapp,
          }),
        });
      }

      const response = await fetch(`/api/admin/templates/${activeTemplate.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail.trim() || undefined,
          phone: activeTemplate.whatsapp.supported && testPhone.trim() ? testPhone.trim() : undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
        result?: {
          email?: { sent?: boolean; skipped?: boolean; error?: string };
          whatsapp?: { sent?: boolean; skipped?: boolean; error?: string; status?: string };
        };
      } | null;

      if (!response.ok) {
        toast.error(body?.error ?? "Could not send test message.");
        return;
      }

      const emailRes = body?.result?.email;
      const waRes = body?.result?.whatsapp;

      if (emailRes) {
        if (emailRes.sent) toast.success(`Test email sent to ${testEmail.trim()}.`);
        else if (emailRes.skipped) toast.info("Email sending is not set up yet.");
        else toast.error(emailRes.error ?? "Test email failed.");
      }
      if (waRes) {
        if (waRes.sent) toast.success(`Test WhatsApp sent to ${testPhone.trim()}.`);
        else if (waRes.skipped) toast.info("WhatsApp sending is not set up yet.");
        else toast.error(waRes.error ?? "Test WhatsApp failed.");
      }

      setTestModalOpen(false);
      router.refresh();
    } finally {
      setSendingTest(false);
    }
  }

  function handleCopyMetaBody() {
    if (!activeTemplate) return;
    const metaText = buildMetaManagerCopy(activeTemplate.whatsapp);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(metaText).then(() => {
        toast.success("Copied WhatsApp text for Meta Business Manager.");
      });
    }
  }

  const sampleVars = useMemo(
    () => (activeTemplate ? buildSampleVariables(activeTemplate) : {}),
    [activeTemplate],
  );

  const previewEmailSubject = activeTemplate
    ? renderTemplateString(activeTemplate.email.subject, sampleVars)
    : "";
  const previewEmailHeading = activeTemplate
    ? renderTemplateString(activeTemplate.email.heading, sampleVars)
    : "";
  const previewEmailBody = activeTemplate
    ? renderTemplateString(activeTemplate.email.body, sampleVars)
    : "";
  const previewEmailCtaLabel = activeTemplate?.email.ctaLabel
    ? renderTemplateString(activeTemplate.email.ctaLabel, sampleVars)
    : "";
  const previewEmailFooter = activeTemplate?.email.footerNote
    ? renderTemplateString(activeTemplate.email.footerNote, sampleVars)
    : "";

  const previewWhatsAppBody = activeTemplate
    ? renderTemplateString(activeTemplate.whatsapp.fallbackBody, sampleVars)
    : "";

  const isChannelEnabled = activeTemplate
    ? channelTab === "email"
      ? activeTemplate.email.enabled
      : activeTemplate.whatsapp.enabled
    : false;

  return (
    <>
      <PageHeader
        title="Automatic Messages"
        description="Edit the emails and WhatsApp messages sent automatically to your customers and team."
        actions={
          <div className="inline-flex rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-1">
            <button
              type="button"
              onClick={() => setMainTab("templates")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                mainTab === "templates"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Mail size={14} />
              Messages
            </button>
            <button
              type="button"
              onClick={() => setMainTab("history")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                mainTab === "history"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <History size={14} />
              Sent History
            </button>
          </div>
        }
      />

      {mainTab === "templates" ? (
        activeTemplate ? (
          <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 sm:p-6">
            {/* Top Row: Message Dropdown + Save / Test */}
            <div className="flex flex-col gap-4 border-b border-outline-variant/50 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full max-w-md">
                <Label htmlFor="select-message-template">Choose a message to edit</Label>
                <Select
                  id="select-message-template"
                  value={activeTemplate.id}
                  onChange={(e) => {
                    const next = data.messageTemplates.find((t) => t.id === e.target.value);
                    if (next) selectTemplate(next);
                  }}
                >
                  {data.messageTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {CATEGORY_LABELS[template.category]} — {template.name}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-xs text-on-surface-variant">
                  {activeTemplate.description}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => setTestModalOpen(true)}
                >
                  <Send size={14} />
                  Send Test
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={saving || !isDirty}
                  onClick={handleSave}
                >
                  <Save size={14} />
                  {saving ? "Saving…" : isDirty ? "Save Changes" : "Saved"}
                </Button>
              </div>
            </div>

              {/* Channel Bar + Simple On/Off Toggle */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-surface-container-low p-1">
                  <button
                    type="button"
                    onClick={() => setChannelTab("email")}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      channelTab === "email"
                        ? "bg-surface-container-lowest text-primary shadow-2xs"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <Mail size={14} />
                    Email
                  </button>
                  {activeTemplate.whatsapp.supported ? (
                    <button
                      type="button"
                      onClick={() => setChannelTab("whatsapp")}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                        channelTab === "whatsapp"
                          ? "bg-surface-container-lowest text-emerald-800 shadow-2xs"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <MessageCircle size={14} />
                      WhatsApp
                    </button>
                  ) : null}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-on-surface">
                  <input
                    type="checkbox"
                    checked={isChannelEnabled}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      updateDraft((draft) => {
                        if (channelTab === "email") draft.email.enabled = checked;
                        else draft.whatsapp.enabled = checked;
                        return draft;
                      });
                    }}
                    className="size-4 accent-primary"
                  />
                  Send automatically
                </label>
              </div>

              {/* Main 2-Column Workspace: Simple Form + Clean Preview */}
              <div className="mt-5 grid gap-6 xl:grid-cols-2">
                {/* Left: Simple Form */}
                <div className="space-y-4">
                  {channelTab === "email" ? (
                    <>
                      <div>
                        <Label htmlFor="tpl-email-subject">Subject</Label>
                        <Input
                          id="tpl-email-subject"
                          value={activeTemplate.email.subject}
                          onChange={(e) =>
                            updateDraft((draft) => {
                              draft.email.subject = e.target.value;
                              return draft;
                            })
                          }
                          className="mt-1.5"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="tpl-email-body">Message</Label>
                          <button
                            type="button"
                            onClick={() => setShowInsertPicker((v) => !v)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <Plus size={13} />
                            Insert customer detail
                          </button>
                        </div>

                        {showInsertPicker ? (
                          <div className="mt-2 flex flex-wrap gap-1.5 rounded-xl bg-surface-container-low p-2.5">
                            {activeTemplate.availableVariables.map((v) => (
                              <button
                                key={v.key}
                                type="button"
                                onClick={() => insertPlaceholder(v.key, v.label)}
                                className="cursor-pointer rounded-full border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface transition-colors hover:border-primary/40 hover:bg-primary-fixed/40 hover:text-primary"
                              >
                                + {v.label}
                              </button>
                            ))}
                          </div>
                        ) : null}

                        <textarea
                          id="tpl-email-body"
                          rows={9}
                          value={activeTemplate.email.body}
                          onChange={(e) =>
                            updateDraft((draft) => {
                              draft.email.body = e.target.value;
                              return draft;
                            })
                          }
                          className="mt-1.5 w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-sm leading-relaxed text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      {/* Collapsible optional email fields */}
                      <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40">
                        <button
                          type="button"
                          onClick={() => setShowMoreEmail((v) => !v)}
                          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Settings2 size={13} />
                            Heading, button &amp; footer
                          </span>
                          {showMoreEmail ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>

                        {showMoreEmail ? (
                          <div className="space-y-3 border-t border-outline-variant/40 p-3.5">
                            <div>
                              <Label htmlFor="tpl-email-heading">Email Title</Label>
                              <Input
                                id="tpl-email-heading"
                                value={activeTemplate.email.heading}
                                onChange={(e) =>
                                  updateDraft((draft) => {
                                    draft.email.heading = e.target.value;
                                    return draft;
                                  })
                                }
                                className="mt-1"
                              />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <Label htmlFor="tpl-email-cta-label">Button Text</Label>
                                <Input
                                  id="tpl-email-cta-label"
                                  value={activeTemplate.email.ctaLabel ?? ""}
                                  onChange={(e) =>
                                    updateDraft((draft) => {
                                      draft.email.ctaLabel = e.target.value;
                                      return draft;
                                    })
                                  }
                                  placeholder="Optional"
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label htmlFor="tpl-email-cta-url">Button Link</Label>
                                <Input
                                  id="tpl-email-cta-url"
                                  value={activeTemplate.email.ctaUrl ?? ""}
                                  onChange={(e) =>
                                    updateDraft((draft) => {
                                      draft.email.ctaUrl = e.target.value;
                                      return draft;
                                    })
                                  }
                                  placeholder="Optional"
                                  className="mt-1 text-xs"
                                />
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="tpl-email-footer">Footer Text</Label>
                              <Input
                                id="tpl-email-footer"
                                value={activeTemplate.email.footerNote ?? ""}
                                onChange={(e) =>
                                  updateDraft((draft) => {
                                    draft.email.footerNote = e.target.value;
                                    return draft;
                                  })
                                }
                                className="mt-1"
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="tpl-wa-body">WhatsApp Message</Label>
                          <button
                            type="button"
                            onClick={() => setShowInsertPicker((v) => !v)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                          >
                            <Plus size={13} />
                            Insert customer detail
                          </button>
                        </div>

                        {showInsertPicker ? (
                          <div className="mt-2 flex flex-wrap gap-1.5 rounded-xl bg-surface-container-low p-2.5">
                            {activeTemplate.availableVariables.map((v) => (
                              <button
                                key={v.key}
                                type="button"
                                onClick={() => insertPlaceholder(v.key, v.label)}
                                className="cursor-pointer rounded-full border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface transition-colors hover:border-emerald-600/40 hover:bg-emerald-50 hover:text-emerald-900"
                              >
                                + {v.label}
                              </button>
                            ))}
                          </div>
                        ) : null}

                        <textarea
                          id="tpl-wa-body"
                          rows={9}
                          value={activeTemplate.whatsapp.fallbackBody}
                          onChange={(e) =>
                            updateDraft((draft) => {
                              draft.whatsapp.fallbackBody = e.target.value;
                              return draft;
                            })
                          }
                          className="mt-1.5 w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-sm leading-relaxed text-on-surface focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                        />
                        <p className="mt-1.5 text-xs text-outline">
                          Tip: Put *asterisks* around words to make them bold on WhatsApp.
                        </p>
                      </div>

                      {/* Collapsible WhatsApp Business Approval Settings */}
                      <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedWa((v) => !v)}
                          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Settings2 size={13} />
                            WhatsApp Business approval settings
                          </span>
                          {showAdvancedWa ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>

                        {showAdvancedWa ? (
                          <div className="space-y-3 border-t border-outline-variant/40 p-3.5">
                            <p className="text-xs leading-relaxed text-on-surface-variant">
                              If you approved a template in Meta WhatsApp Manager for sending outside the 24-hour reply window, enter its name below.
                            </p>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <Label htmlFor="tpl-wa-name">Approved Template Name</Label>
                                <Input
                                  id="tpl-wa-name"
                                  value={activeTemplate.whatsapp.metaTemplateName}
                                  onChange={(e) =>
                                    updateDraft((draft) => {
                                      draft.whatsapp.metaTemplateName = e.target.value;
                                      return draft;
                                    })
                                  }
                                  placeholder="Optional"
                                  className="mt-1 text-xs"
                                />
                              </div>
                              <div>
                                <Label htmlFor="tpl-wa-lang">Language</Label>
                                <Input
                                  id="tpl-wa-lang"
                                  value={activeTemplate.whatsapp.metaTemplateLanguage}
                                  onChange={(e) =>
                                    updateDraft((draft) => {
                                      draft.whatsapp.metaTemplateLanguage = e.target.value;
                                      return draft;
                                    })
                                  }
                                  placeholder="en_US"
                                  className="mt-1 text-xs"
                                />
                              </div>
                            </div>

                            {activeTemplate.id === "order_confirmation" ? (
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-on-surface">
                                <input
                                  type="checkbox"
                                  checked={activeTemplate.whatsapp.hasDocumentHeader}
                                  onChange={(e) =>
                                    updateDraft((draft) => {
                                      draft.whatsapp.hasDocumentHeader = e.target.checked;
                                      return draft;
                                    })
                                  }
                                  className="size-4 accent-emerald-700"
                                />
                                Attach PDF receipt in template header
                              </label>
                            ) : null}

                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-on-surface-variant">
                                  Template fields
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={handleCopyMetaBody}
                                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                                  >
                                    <Copy size={12} />
                                    Copy for Meta
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraft((draft) => {
                                        draft.whatsapp.parameterMapping.push("{{firstName}}");
                                        return draft;
                                      })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                  >
                                    <Plus size={12} />
                                    Add
                                  </button>
                                </div>
                              </div>

                              {activeTemplate.whatsapp.parameterMapping.map((param, index) => (
                                <div key={index} className="flex items-center gap-2">
                                  <span className="w-8 shrink-0 text-center text-xs font-semibold text-outline">
                                    #{index + 1}
                                  </span>
                                  <Input
                                    value={param}
                                    onChange={(e) =>
                                      updateDraft((draft) => {
                                        draft.whatsapp.parameterMapping[index] = e.target.value;
                                        return draft;
                                      })
                                    }
                                    className="h-8 text-xs"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Remove field"
                                    onClick={() =>
                                      updateDraft((draft) => {
                                        draft.whatsapp.parameterMapping.splice(index, 1);
                                        return draft;
                                      })
                                    }
                                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-outline hover:bg-secondary/10 hover:text-secondary"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleReset}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-outline hover:text-on-surface disabled:opacity-50"
                    >
                      <RotateCcw size={12} />
                      Restore original wording
                    </button>
                  </div>
                </div>

                {/* Right: Clean Preview */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-outline">
                    Preview
                  </p>

                  {channelTab === "email" ? (
                    <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-[#fff8f6] p-4">
                      <p className="mb-3 truncate text-xs text-on-surface-variant">
                        <span className="text-outline">Subject:</span>{" "}
                        <strong className="text-on-surface">{previewEmailSubject}</strong>
                      </p>

                      <div className="overflow-hidden rounded-xl border border-[#e2dad4] bg-[#fffdfb]">
                        <div className="h-1.5 bg-[#052d16]" />
                        <div className="p-5">
                          <h3 className="text-base font-bold text-[#052d16]">
                            {previewEmailHeading}
                          </h3>
                          <div className="mt-3 space-y-2.5 whitespace-pre-line text-[13px] leading-relaxed text-[#2e332e]">
                            {previewEmailBody}
                          </div>
                          {previewEmailCtaLabel ? (
                            <div className="mt-4">
                              <span className="inline-block rounded-lg bg-[#052d16] px-4 py-2 text-xs font-semibold text-white">
                                {previewEmailCtaLabel}
                              </span>
                            </div>
                          ) : null}
                          {activeTemplate.id === "order_confirmation" ? (
                            <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#fff8f6] px-3 py-2 text-xs text-[#555b55]">
                              <FileText size={14} className="text-[#052d16]" />
                              <span>Official PDF receipt attached automatically</span>
                            </div>
                          ) : null}
                          {previewEmailFooter ? (
                            <div className="mt-5 border-t border-[#ece4de] pt-3 text-[11px] text-[#727971]">
                              {previewEmailFooter}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-[#efeae2]">
                      <div className="bg-[#075e54] px-4 py-3 text-white">
                        <p className="text-sm font-semibold">SmartMushroom</p>
                      </div>

                      <div className="p-4">
                        <div className="max-w-[92%] rounded-xl rounded-tl-none bg-white p-3.5 text-[13px] leading-relaxed text-[#111b21] shadow-2xs">
                          {activeTemplate.id === "order_confirmation" &&
                          activeTemplate.whatsapp.hasDocumentHeader ? (
                            <div className="mb-2.5 flex items-center gap-2.5 rounded-lg bg-[#f0f2f5] p-2.5">
                              <div className="grid size-8 shrink-0 place-items-center rounded-md bg-red-600 text-[10px] font-bold text-white">
                                PDF
                              </div>
                              <p className="truncate text-xs font-medium text-[#111b21]">
                                SmartMushroom-Receipt.pdf
                              </p>
                            </div>
                          ) : null}

                          <div className="whitespace-pre-line">
                            {renderWhatsAppBold(previewWhatsAppBody)}
                          </div>

                          <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                            <span>09:15 AM</span>
                            <CheckCheck size={13} className="text-[#53bdeb]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
            </div>
          </div>
        ) : null
      ) : (
        /* SIMPLE SENT HISTORY TAB */
        <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 px-5 py-4">
            <h2 className="font-headline text-base font-bold text-on-surface">
              Recently Sent Messages
            </h2>
            <Select
              value={logChannelFilter}
              onChange={(e) =>
                setLogChannelFilter(e.target.value as "all" | "email" | "whatsapp")
              }
              className="w-36"
            >
              <option value="all">All channels</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
            </Select>
          </div>

          {filteredLogs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No messages sent yet"
              description="Automatic emails and WhatsApp messages sent by your store will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-container-low text-xs font-semibold text-outline">
                  <tr>
                    <th className="px-5 py-3">When</th>
                    <th className="px-5 py-3">Message</th>
                    <th className="px-5 py-3">Channel</th>
                    <th className="px-5 py-3">Sent To</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-surface-container-low/40">
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-on-surface-variant">
                        <p className="font-medium text-on-surface">
                          {relativeDate(log.sentAt, liveNow ?? undefined)}
                        </p>
                        <p className="text-outline">{formatDateTime(log.sentAt)}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-on-surface">{log.templateName}</p>
                        {log.error ? (
                          <p className="max-w-sm truncate text-xs text-secondary">{log.error}</p>
                        ) : (
                          <p className="max-w-sm truncate text-xs text-outline">{log.preview}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-on-surface-variant">
                        {log.channel === "whatsapp" ? "WhatsApp" : "Email"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-on-surface">
                        {log.recipient}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <Pill
                          tone={
                            log.status === "sent"
                              ? "forest"
                              : log.status === "skipped"
                                ? "warning"
                                : "ember"
                          }
                        >
                          {log.status === "sent" ? (
                            <>
                              <Check size={11} className="mr-1" />
                              Delivered
                            </>
                          ) : log.status === "skipped" ? (
                            "Not sent"
                          ) : (
                            "Failed"
                          )}
                        </Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Simple Send Test Modal */}
      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title="Send a Test Message"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-on-surface-variant">
            See how <strong>{activeTemplate?.name}</strong> looks in your own inbox or WhatsApp before customers receive it.
          </p>

          <div>
            <Label htmlFor="test-email-input">Email address</Label>
            <Input
              id="test-email-input"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5"
            />
          </div>

          {activeTemplate?.whatsapp.supported ? (
            <div>
              <Label htmlFor="test-phone-input">WhatsApp number (optional)</Label>
              <Input
                id="test-phone-input"
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="0712345678"
                className="mt-1.5"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-outline-variant/50 pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={sendingTest}
              onClick={() => setTestModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={sendingTest}
              onClick={handleSendTest}
            >
              <Send size={14} />
              {sendingTest ? "Sending…" : "Send Test"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
