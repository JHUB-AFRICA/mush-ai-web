"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCheck,
  Eye,
  Mail,
  Maximize2,
  MessageCircle,
  Minimize2,
  MoreVertical,
  Search,
  Send,
  X,
} from "lucide-react";
import type {
  AdminView,
  OutgoingMessageTemplate,
  OutgoingTemplateCategory,
  OutgoingTemplateId,
} from "@/lib/admin/types";
import {
  buildSampleVariables,
  buildTemplateEmailHtml,
  renderTemplateString,
} from "@/lib/message-templates";
import { adminTestTemplateSchema } from "@/lib/schemas";
import { useAdminToast } from "./AdminToast";
import {
  Button,
  DataTableContainer,
  EmptyState,
  FilterCard,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Tooltip,
} from "./ui";

const GROUP_LABELS: Record<OutgoingTemplateCategory, string> = {
  orders: "Orders",
  lifecycle: "Follow-ups",
  engagement: "Engagement",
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

  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<"all" | OutgoingTemplateCategory>("all");

  // Preview Modal state
  const [previewId, setPreviewId] = useState<OutgoingTemplateId | null>(null);
  const [previewChannel, setPreviewChannel] = useState<"email" | "whatsapp">("email");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);

  // Row dropdown menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Test Send Modal state
  const [testTargetId, setTestTargetId] = useState<OutgoingTemplateId | null>(null);
  const [testEmail, setTestEmail] = useState(data.admin.email || "");
  const [testPhone, setTestPhone] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openMenuId]);

  useEffect(() => {
    if (!previewId) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPreviewId(null);
        setPreviewFullscreen(false);
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [previewId]);

  const templates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.messageTemplates.filter((t) => {
      if (groupFilter !== "all" && t.category !== groupFilter) return false;
      if (!needle) return true;
      return `${t.name} ${t.description} ${t.triggerLabel} ${GROUP_LABELS[t.category]}`
        .toLowerCase()
        .includes(needle);
    });
  }, [data.messageTemplates, query, groupFilter]);

  const previewTemplate =
    data.messageTemplates.find((t) => t.id === previewId) ?? null;
  const testTemplate =
    data.messageTemplates.find((t) => t.id === testTargetId) ?? null;

  function openPreview(
    template: OutgoingMessageTemplate,
    channel: "email" | "whatsapp" = "email",
  ) {
    setOpenMenuId(null);
    setPreviewId(template.id);
    setPreviewChannel(
      channel === "whatsapp" && template.whatsapp.supported ? "whatsapp" : "email",
    );
    setPreviewFullscreen(false);
  }

  async function handleSendTest() {
    if (!testTemplate) return;
    const parsed = adminTestTemplateSchema.safeParse({
      email: testEmail || undefined,
      phone: testTemplate.whatsapp.supported && testPhone ? testPhone : undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter a valid email or phone number.");
      return;
    }
    setSendingTest(true);
    try {
      const response = await fetch(`/api/admin/templates/${testTemplate.id}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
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
        else if (emailRes.skipped) toast.info("Email sending is not configured yet.");
        else toast.error(emailRes.error ?? "Test email failed.");
      }
      if (waRes) {
        if (waRes.sent) toast.success(`Test WhatsApp sent to ${testPhone.trim()}.`);
        else if (waRes.skipped) toast.info("WhatsApp sending is not configured yet.");
        else toast.error(waRes.error ?? "Test WhatsApp failed.");
      }

      setTestTargetId(null);
      router.refresh();
    } finally {
      setSendingTest(false);
    }
  }

  const previewSampleVars = useMemo(
    () => (previewTemplate ? buildSampleVariables(previewTemplate) : {}),
    [previewTemplate],
  );

  const previewEmailHtml = useMemo(() => {
    if (!previewTemplate) return "";
    const extraHtml =
      previewTemplate.id === "order_confirmation"
        ? `<div style="margin-top:20px;border-top:1px dashed #d7cfc9;padding-top:16px;">
             <table style="width:100%;border-collapse:collapse;font-size:13px;">
               <tr>
                 <td style="padding:6px 0;color:#424842;">Button Grain Spawn &times; 4</td>
                 <td style="padding:6px 0;text-align:right;font-weight:600;color:#052d16;">KSh 8,000</td>
               </tr>
               <tr>
                 <td style="padding:6px 0;color:#424842;">Pasteurized Substrate &times; 2</td>
                 <td style="padding:6px 0;text-align:right;font-weight:600;color:#052d16;">KSh 4,400</td>
               </tr>
               <tr>
                 <td style="padding:10px 0 0;border-top:1px solid #e2d8d1;font-weight:700;color:#052d16;">Total Paid (M-Pesa)</td>
                 <td style="padding:10px 0 0;border-top:1px solid #e2d8d1;text-align:right;font-weight:800;font-size:15px;color:#052d16;">KSh 12,400</td>
               </tr>
             </table>
             <p style="margin:12px 0 0;font-size:11px;color:#6f756e;">Official SmartMushroom PDF receipt attached automatically.</p>
           </div>`
        : undefined;

    return buildTemplateEmailHtml({
      template: previewTemplate,
      variables: previewSampleVars,
      logoUrl: "/smartmushroom_logo.png",
      extraHtml,
    });
  }, [previewTemplate, previewSampleVars]);

  const previewEmailSubject = previewTemplate
    ? renderTemplateString(previewTemplate.email.subject, previewSampleVars)
    : "";

  const previewWhatsAppBody = previewTemplate
    ? renderTemplateString(previewTemplate.whatsapp.fallbackBody, previewSampleVars)
    : "";

  return (
    <>
      <PageHeader
        title="Email Previews"
        description="Preview your automated email and WhatsApp templates."
      />

      <FilterCard
        title="Filters"
        subtitle="Refine results"
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-3 text-outline" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="pl-9"
            />
          </div>
          <Select
            value={groupFilter}
            onChange={(e) =>
              setGroupFilter(e.target.value as "all" | OutgoingTemplateCategory)
            }
          >
            <option value="all">All groups</option>
            <option value="orders">Orders</option>
            <option value="lifecycle">Follow-ups</option>
            <option value="engagement">Engagement</option>
            <option value="internal">Team Alerts</option>
          </Select>
        </div>
      </FilterCard>

      {templates.length === 0 ? (
        <DataTableContainer>
          <EmptyState
            icon={Mail}
            title="No templates found"
            description="Try clearing your search or selecting another group."
          />
        </DataTableContainer>
      ) : viewMode === "list" ? (
        <DataTableContainer className="border border-outline-variant/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-outline-variant/50 bg-surface-container-low/70 text-[11px] font-semibold uppercase tracking-wider text-outline">
              <tr>
                <th className="px-6 py-3.5">Name</th>
                <th className="px-6 py-3.5">Group</th>
                <th className="px-6 py-3.5">Description</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {templates.map((template) => {
                const menuOpen = openMenuId === template.id;

                return (
                  <tr
                    key={template.id}
                    onClick={() => openPreview(template)}
                    className="group cursor-pointer transition-colors hover:bg-surface-container-low/60"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="font-medium text-on-surface transition-colors group-hover:text-primary">
                          {template.name}
                        </span>
                        {!template.email.enabled &&
                        (!template.whatsapp.supported || !template.whatsapp.enabled) ? (
                          <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[10px] font-semibold text-outline">
                            Paused
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <span className="inline-flex items-center rounded-full border border-outline-variant/80 bg-surface-container-low/60 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                        {GROUP_LABELS[template.category]}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-on-surface-variant">
                      <span className="line-clamp-1">{template.triggerLabel}</span>
                    </td>

                    <td
                      className="whitespace-nowrap px-6 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative inline-flex items-center gap-1.5">
                        <Tooltip content="Preview message">
                          <button
                            type="button"
                            aria-label={`Preview ${template.name}`}
                            onClick={() => openPreview(template)}
                            className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-primary-fixed/40 hover:text-primary"
                          >
                            <Eye size={14} />
                          </button>
                        </Tooltip>

                        <div
                          className="relative"
                          ref={menuOpen ? menuContainerRef : undefined}
                        >
                          <Tooltip content="More actions">
                            <button
                              type="button"
                              aria-label={`Actions for ${template.name}`}
                              onClick={() =>
                                setOpenMenuId(menuOpen ? null : template.id)
                              }
                              className="grid size-8 cursor-pointer place-items-center rounded-full border border-outline-variant/70 bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-surface-container-low hover:text-on-surface"
                            >
                              <MoreVertical size={14} />
                            </button>
                          </Tooltip>

                          {menuOpen ? (
                            <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-1.5 text-left shadow-[0_12px_32px_rgba(5,45,22,0.14)]">
                              <button
                                type="button"
                                onClick={() => openPreview(template, "email")}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                <Eye size={13} className="text-primary" />
                                Preview Email
                              </button>
                              {template.whatsapp.supported ? (
                                <button
                                  type="button"
                                  onClick={() => openPreview(template, "whatsapp")}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                                >
                                  <MessageCircle size={13} className="text-primary" />
                                  Preview WhatsApp
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setTestTargetId(template.id);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                <Send size={13} className="text-on-surface-variant" />
                                Send test
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableContainer>
      ) : (
        /* Grid View */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <div
              key={template.id}
              onClick={() => openPreview(template)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openPreview(template);
                }
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 transition-all hover:border-primary/40 hover:shadow-[0_6px_22px_rgba(5,45,22,0.07)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-outline-variant/80 bg-surface-container-low/60 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                    {GROUP_LABELS[template.category]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Mail
                      size={13}
                      className={template.email.enabled ? "text-primary" : "text-outline/35"}
                    />
                    {template.whatsapp.supported ? (
                      <MessageCircle
                        size={13}
                        className={
                          template.whatsapp.enabled ? "text-primary" : "text-outline/35"
                        }
                      />
                    ) : null}
                  </div>
                </div>
                <h3 className="mt-3 font-headline text-base font-bold text-on-surface group-hover:text-primary">
                  {template.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  {template.triggerLabel}
                </p>
              </div>

              <div
                className="mt-4 flex items-center justify-between border-t border-outline-variant/40 pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => openPreview(template)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Eye size={13} />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setTestTargetId(template.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface"
                >
                  <Send size={13} />
                  Send test
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PREVIEW MODAL (expands to whole page when fullscreen is toggled) */}
      {previewTemplate ? (
        <div
          className={`fixed inset-0 z-[110] flex items-center justify-center bg-black/45 backdrop-blur-[2px] ${
            previewFullscreen ? "p-0" : "p-3 sm:p-6"
          }`}
          onClick={() => {
            setPreviewId(null);
            setPreviewFullscreen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={previewTemplate.name}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden bg-[#f6efea] shadow-[0_24px_64px_rgba(5,45,22,0.28)] transition-all ${
              previewFullscreen
                ? "h-screen w-screen rounded-none border-0"
                : "h-[86vh] w-full max-w-3xl rounded-2xl border border-outline-variant/60"
            }`}
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 bg-[#f6efea] px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="truncate font-headline text-lg font-bold text-on-surface">
                  {previewTemplate.name}
                </h2>
                <p className="truncate text-xs text-on-surface-variant">
                  {previewTemplate.triggerLabel}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {previewTemplate.whatsapp.supported ? (
                  <div className="inline-flex rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewChannel("email")}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        previewChannel === "email"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <Mail size={12} />
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewChannel("whatsapp")}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        previewChannel === "whatsapp"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <MessageCircle size={12} />
                      WhatsApp
                    </button>
                  </div>
                ) : null}

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setTestTargetId(previewTemplate.id)}
                >
                  <Send size={13} />
                  Send test
                </Button>

                <Tooltip content={previewFullscreen ? "Exit full page" : "Expand full page"}>
                  <button
                    type="button"
                    aria-label={previewFullscreen ? "Exit full page" : "Expand full page"}
                    onClick={() => setPreviewFullscreen((v) => !v)}
                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-black/5 hover:text-on-surface"
                  >
                    {previewFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  </button>
                </Tooltip>

                <Tooltip content="Close">
                  <button
                    type="button"
                    aria-label="Close preview"
                    onClick={() => {
                      setPreviewId(null);
                      setPreviewFullscreen(false);
                    }}
                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-black/5 hover:text-on-surface"
                  >
                    <X size={17} />
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Subject Strip */}
            {previewChannel === "email" ? (
              <div className="border-b border-outline-variant/40 bg-surface-container-lowest/80 px-6 py-2.5 text-xs text-on-surface-variant">
                <span className="font-medium text-outline">Subject:</span>{" "}
                <strong className="text-on-surface">{previewEmailSubject}</strong>
              </div>
            ) : null}

            {/* Rendered Viewport */}
            <div className="flex-1 overflow-hidden bg-[#f6efea]">
              {previewChannel === "email" ? (
                <iframe
                  title={`${previewTemplate.name} email preview`}
                  srcDoc={previewEmailHtml}
                  sandbox="allow-same-origin"
                  className="h-full w-full border-0 bg-[#f6efea]"
                />
              ) : (
                <div className="flex h-full items-start justify-center overflow-y-auto p-6">
                  <div className="w-full max-w-md overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-low shadow-md">
                    <div className="flex items-center gap-3 bg-primary px-4 py-3 text-on-primary">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/smartmushroom_logo.png"
                        alt="SmartMushroom"
                        className="size-8 rounded-full bg-white p-1 object-contain"
                      />
                      <div>
                        <p className="text-sm font-semibold">SmartMushroom Kenya</p>
                        <p className="text-[11px] text-primary-fixed-dim">Official Business Account</p>
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="rounded-xl rounded-tl-none bg-white p-4 text-[13.5px] leading-relaxed text-[#111b21] shadow-2xs">
                        {previewTemplate.id === "order_confirmation" &&
                        previewTemplate.whatsapp.hasDocumentHeader ? (
                          <div className="mb-3 flex items-center gap-2.5 rounded-lg bg-[#f0f2f5] p-2.5">
                            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-[10px] font-bold text-on-secondary">
                              PDF
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#111b21]">
                                SmartMushroom-Receipt-SM-10421.pdf
                              </p>
                              <p className="text-[11px] text-[#667781]">1 page · PDF Document</p>
                            </div>
                          </div>
                        ) : null}

                        <div className="whitespace-pre-line">
                          {renderWhatsAppBold(previewWhatsAppBody)}
                        </div>

                        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                          <span>09:15 AM</span>
                          <CheckCheck size={14} className="text-primary" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* SEND TEST MODAL */}
      <Modal
        open={Boolean(testTemplate)}
        onClose={() => setTestTargetId(null)}
        title="Send a Test Message"
        width="max-w-md"
      >
        {testTemplate ? (
          <div className="space-y-4">
            <p className="text-sm text-on-surface-variant">
              Send a sample of <strong>{testTemplate.name}</strong> to your inbox or WhatsApp.
            </p>

            <div>
              <Label htmlFor="test-email-input">Email address</Label>
              <Input
                id="test-email-input"
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            {testTemplate.whatsapp.supported ? (
              <div>
                <Label htmlFor="test-phone-input">WhatsApp number (optional)</Label>
                <Input
                  id="test-phone-input"
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="0712345678"
                />
              </div>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-outline-variant/50 pt-4">
              <Button
                type="button"
                variant="ghost"
                disabled={sendingTest}
                onClick={() => setTestTargetId(null)}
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
        ) : null}
      </Modal>
    </>
  );
}
