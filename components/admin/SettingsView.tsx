"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { relativeDate } from "@/lib/admin/format";
import {
  adminAccountSchema,
  adminInviteSchema,
  adminSettingsSchema,
} from "@/lib/schemas";
import type {
  AdminRole,
  AdminSettings,
  AdminView,
  InvitedAdminSummary,
  OutgoingMessageTemplate,
} from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { useLiveNow } from "./useLiveNow";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Pill,
  SectionTitle,
  Toggle,
  Tooltip,
} from "./ui";

export default function SettingsView({
  data,
  currentAdmin,
}: {
  data: AdminView;
  currentAdmin: { email: string; role: AdminRole };
}) {
  const router = useRouter();
  const toast = useAdminToast();
  const isOwner = currentAdmin.role === "owner";

  const [settings, setSettings] = useState<AdminSettings>(data.settings);
  const [templates, setTemplates] = useState<OutgoingMessageTemplate[]>(
    data.messageTemplates,
  );
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState(currentAdmin.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, startSaving] = useTransition();

  // Invite admin state (Owner only)
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [recentInvite, setRecentInvite] = useState<{
    email: string;
    temporaryPassword: string;
    emailSent: boolean;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [removeCandidate, setRemoveCandidate] =
    useState<InvitedAdminSummary | null>(null);
  const liveNow = useLiveNow(30_000);

  async function toggleTemplateChannel(
    template: OutgoingMessageTemplate,
    channel: "email" | "whatsapp",
  ) {
    const key = `${template.id}:${channel}`;
    setTogglingKey(key);
    const nextEmail =
      channel === "email"
        ? { ...template.email, enabled: !template.email.enabled }
        : template.email;
    const nextWhatsApp =
      channel === "whatsapp"
        ? { ...template.whatsapp, enabled: !template.whatsapp.enabled }
        : template.whatsapp;

    try {
      const response = await fetch(`/api/admin/templates/${template.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, whatsapp: nextWhatsApp }),
      });
      if (!response.ok) {
        toast.error("Could not update auto-send preference.");
        return;
      }
      setTemplates((prev) =>
        prev.map((item) =>
          item.id === template.id
            ? { ...item, email: nextEmail, whatsapp: nextWhatsApp }
            : item,
        ),
      );
      const isNowOn = channel === "email" ? nextEmail.enabled : nextWhatsApp.enabled;
      toast.undoable(
        `${template.name} (${channel === "email" ? "Email" : "WhatsApp"}) ${
          isNowOn ? "enabled" : "paused"
        }.`,
        {
          tone: "success",
          onUndo: async () => {
            await fetch(`/api/admin/templates/${template.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: template.email,
                whatsapp: template.whatsapp,
              }),
            });
            setTemplates((prev) =>
              prev.map((item) => (item.id === template.id ? template : item)),
            );
            toast.info(`Reverted ${template.name} setting.`);
            router.refresh();
          },
        },
      );
      router.refresh();
    } finally {
      setTogglingKey(null);
    }
  }

  function saveSettings() {
    const parsed = adminSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check store settings.");
      return;
    }
    startSaving(async () => {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (response.ok) {
        toast.success("Store settings saved.");
        router.refresh();
      } else {
        toast.error(body?.error ?? "Could not save settings.");
      }
    });
  }

  function saveAccount() {
    const parsed = adminAccountSchema.safeParse({
      email: adminEmail,
      currentPassword,
      newPassword: newPassword || undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your account details.");
      return;
    }
    startSaving(async () => {
      const response = await fetch("/api/admin/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (response.ok) {
        toast.success("Admin account updated.");
        setCurrentPassword("");
        setNewPassword("");
        router.refresh();
      } else {
        toast.error(body?.error ?? "Could not update the admin account.");
      }
    });
  }

  function sendInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOwner) return;
    setRecentInvite(null);

    const parsed = adminInviteSchema.safeParse({
      email: inviteEmail,
      name: inviteName || undefined,
      temporaryPassword: invitePassword || undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check the invitation details.");
      return;
    }

    startSaving(async () => {
      const response = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await response.json().catch(() => null)) as {
        admin?: InvitedAdminSummary;
        temporaryPassword?: string;
        emailSent?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !body?.admin || !body?.temporaryPassword) {
        toast.error(body?.error ?? "Could not invite administrator.");
        return;
      }

      setRecentInvite({
        email: body.admin.email,
        temporaryPassword: body.temporaryPassword,
        emailSent: Boolean(body.emailSent),
      });
      setInviteEmail("");
      setInviteName("");
      setInvitePassword("");
      toast.success(
        body.emailSent
          ? `Invitation emailed to ${body.admin.email}.`
          : `Admin account created for ${body.admin.email}.`,
        body.emailSent
          ? undefined
          : "Share their temporary login credentials shown under Admin team & invites.",
      );
      router.refresh();
    });
  }

  function confirmRemoveAdmin(target: InvitedAdminSummary) {
    if (!isOwner) return;
    startSaving(async () => {
      const response = await fetch(`/api/admin/team/${target.id}`, {
        method: "DELETE",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        toast.error(body?.error ?? "Could not remove invited administrator.");
        return;
      }
      setRemoveCandidate(null);
      toast.success(
        `${target.email} was removed.`,
        "Their admin console access has been revoked immediately.",
      );
      router.refresh();
    });
  }

  async function copyInviteCredentials() {
    if (!recentInvite) return;
    const text = `SmartMushroom Admin Console\nLogin: ${window.location.origin}/admin/login\nEmail: ${recentInvite.email}\nTemporary Password: ${recentInvite.temporaryPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      toast.success("Login credentials copied to clipboard.");
      setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      toast.error("Could not copy credentials to clipboard.");
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Configure your store details, notifications, administrator account, and team access."
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Store Profile Card */}
        <Card>
          <SectionTitle
            title="Store profile"
            subtitle="Shown across the admin console and customer emails"
            action={<Store size={18} className="text-outline" />}
          />
          <div className="space-y-5 p-6">
            <div>
              <Label htmlFor="store-name">Store name</Label>
              <Input
                id="store-name"
                value={settings.storeName}
                onChange={(event) =>
                  setSettings({ ...settings, storeName: event.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="support-email">Support email</Label>
              <Input
                id="support-email"
                type="email"
                value={settings.supportEmail}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    supportEmail: event.target.value,
                  })
                }
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  value={settings.currency}
                  maxLength={4}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      currency: event.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="timezone">Timezone</Label>
                <Input
                  id="timezone"
                  value={settings.timezone}
                  onChange={(event) =>
                    setSettings({ ...settings, timezone: event.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="low-stock">Low-stock threshold</Label>
              <Input
                id="low-stock"
                type="number"
                min="0"
                value={settings.lowStockThreshold}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    lowStockThreshold: Number(event.target.value),
                  })
                }
              />
              <p className="mt-1 text-label-sm text-outline">
                Products at or below this level appear in the dashboard alert.
              </p>
            </div>
            <div className="border-t border-outline-variant/60">
              <Toggle
                label="New order notifications"
                description="Show an alert in the console for pending orders."
                checked={settings.orderNotifications}
                onChange={(value) =>
                  setSettings({ ...settings, orderNotifications: value })
                }
              />
              <Toggle
                label="Low-stock notifications"
                description="Flag products that need restocking."
                checked={settings.lowStockNotifications}
                onChange={(value) =>
                  setSettings({ ...settings, lowStockNotifications: value })
                }
              />
              <Toggle
                label="Newsletter digest"
                description="Prepare a weekly summary for subscribers."
                checked={settings.newsletterDigest}
                onChange={(value) =>
                  setSettings({ ...settings, newsletterDigest: value })
                }
              />
            </div>
            <div className="flex justify-end border-t border-outline-variant/60 pt-4">
              <Button
                variant="primary"
                onClick={saveSettings}
                disabled={saving}
                className="cursor-pointer"
              >
                <Save size={16} />
                {saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </div>
        </Card>

        {/* Your Administrator Account Card */}
        <Card>
          <SectionTitle
            title="Your administrator account"
            subtitle={
              isOwner
                ? "Primary store administrator with full team permissions"
                : "Invited administrator account"
            }
            action={<ShieldCheck size={18} className="text-outline" />}
          />
          <div className="space-y-5 p-6">
            <div className="rounded-xl bg-primary p-4 text-on-primary">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-on-primary/12">
                    <KeyRound size={18} />
                  </span>
                  <div>
                    <p className="text-label-sm text-on-primary/70">
                      Signed in as
                    </p>
                    <p className="font-label-md">{currentAdmin.email}</p>
                  </div>
                </div>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-on-primary">
                  {isOwner ? "Primary Admin" : "Invited Admin"}
                </span>
              </div>
            </div>

            <div>
              <Label htmlFor="admin-email">Admin email</Label>
              <Input
                id="admin-email"
                type="email"
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                placeholder="Required to save any change"
              />
            </div>
            <div>
              <Label htmlFor="new-password">New password (optional)</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <p className="rounded-xl bg-surface-container-low p-3 text-body-sm text-on-surface-variant">
              Passwords are stored as salted scrypt hashes. After signing in
              with a temporary password, update it here right away.
            </p>
            <div className="flex justify-end border-t border-outline-variant/60 pt-4">
              <Button
                variant="primary"
                onClick={saveAccount}
                disabled={saving}
                className="cursor-pointer"
              >
                <Save size={16} />
                {saving ? "Saving…" : "Update account"}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Team Access & Invited Admins (Owner-only management) */}
      <Card className="mt-6 overflow-hidden">
        <SectionTitle
          title="Admin team & invites"
          subtitle={
            isOwner
              ? "Invite additional administrators by email or revoke access at any time"
              : "Team invitations are managed exclusively by the primary administrator"
          }
          action={<Users size={18} className="text-outline" />}
        />

        {isOwner ? (
          <div className="space-y-6 p-6">
            {/* Invite Form */}
            <form
              onSubmit={sendInvite}
              className="rounded-2xl bg-surface-container-low/70 p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <UserPlus size={16} className="text-primary" />
                <h3 className="font-headline text-sm font-bold text-on-surface">
                  Invite another administrator
                </h3>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="invite-email">Email address *</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    required
                    placeholder="colleague@smartmushroom.co.ke"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="invite-name">Full name (optional)</Label>
                  <Input
                    id="invite-name"
                    type="text"
                    placeholder="e.g. Grace Wanjiru"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="invite-password">
                    Temporary password (optional)
                  </Label>
                  <Input
                    id="invite-password"
                    type="text"
                    placeholder="Auto-generated if left blank"
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-outline">
                  Invited admins can manage the store but cannot invite or
                  remove other admins.
                </p>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving || !inviteEmail.trim()}
                  className="cursor-pointer"
                >
                  <UserPlus size={15} />
                  {saving ? "Inviting…" : "Send admin invite"}
                </Button>
              </div>
            </form>

            {/* Newly Created Credentials Banner */}
            {recentInvite ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-fixed/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-on-primary-fixed">
                  <p className="font-bold">
                    Temporary credentials for {recentInvite.email}
                  </p>
                  <p className="mt-1">
                    Password:{" "}
                    <code className="rounded bg-white/80 px-2 py-0.5 font-mono font-bold text-primary">
                      {recentInvite.temporaryPassword}
                    </code>
                    {recentInvite.emailSent
                      ? " · Also emailed to them."
                      : " · Share directly with them to sign in at /admin/login."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyInviteCredentials()}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90"
                >
                  {copiedInvite ? (
                    <>
                      <Check size={14} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy login details
                    </>
                  )}
                </button>
              </div>
            ) : null}

            {/* Active Admin Roster */}
            <div className="divide-y divide-outline-variant/40 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest">
              {/* Primary Owner Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    {data.admin.email}
                  </p>
                  <p className="text-xs text-outline">
                    Primary store administrator
                  </p>
                </div>
                <Pill tone="forest">Primary Admin</Pill>
              </div>

              {/* Invited Admins */}
              {data.invitedAdmins.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-outline">
                  No additional administrators have been invited yet.
                </div>
              ) : (
                data.invitedAdmins.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-on-surface">
                        {member.name ? `${member.name} · ` : ""}
                        <span className="font-mono text-xs sm:text-sm">
                          {member.email}
                        </span>
                      </p>
                      <p className="text-xs text-outline">
                        Invited {relativeDate(member.invitedAt, liveNow ?? undefined)} by{" "}
                        {member.invitedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Pill tone="neutral">Invited Admin</Pill>
                      <Tooltip content={`Revoke access for ${member.email}`}>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setRemoveCandidate(member)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-secondary/35 px-3 text-xs font-semibold text-secondary transition-colors hover:bg-secondary/10 disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                          Remove
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-6 py-6 text-sm text-on-surface-variant">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-container-low text-outline">
              <Lock size={16} />
            </span>
            <p>
              You are signed in as an invited administrator. Only the primary
              administrator (
              <span className="font-medium text-on-surface">
                {data.admin.email}
              </span>
              ) can invite new admins or remove existing team members.
            </p>
          </div>
        )}
      </Card>

      {/* Automatic Outgoing Messages Preferences */}
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 px-6 py-4">
          <SectionTitle
            title="Automatic Messages"
            subtitle="Choose which automatic emails and WhatsApp messages are sent by the system."
          />
          <Pill tone="forest">
            <Mail size={12} className="mr-1" />
            {templates.filter((t) => t.email.enabled).length} / {templates.length} active
          </Pill>
        </div>

        <div className="divide-y divide-outline-variant/50 px-6">
          {templates.map((template) => {
            const emailBusy = togglingKey === `${template.id}:email`;
            const waBusy = togglingKey === `${template.id}:whatsapp`;

            return (
              <div
                key={template.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface">
                    {template.name}
                  </p>
                  <p className="text-xs text-outline">{template.triggerLabel}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 px-3 py-1.5 text-xs font-medium text-on-surface">
                    <input
                      type="checkbox"
                      checked={template.email.enabled}
                      disabled={emailBusy}
                      onChange={() => toggleTemplateChannel(template, "email")}
                      className="size-3.5 accent-primary"
                    />
                    <Mail size={13} className="text-primary" />
                    Email
                  </label>

                  {template.whatsapp.supported ? (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 px-3 py-1.5 text-xs font-medium text-on-surface">
                      <input
                        type="checkbox"
                        checked={template.whatsapp.enabled}
                        disabled={waBusy}
                        onChange={() => toggleTemplateChannel(template, "whatsapp")}
                        className="size-3.5 accent-primary"
                      />
                      <MessageCircle size={13} className="text-primary" />
                      WhatsApp
                    </label>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Remove Invited Admin Confirmation Modal */}
      <Modal
        open={Boolean(removeCandidate)}
        onClose={() => setRemoveCandidate(null)}
        title="Remove Administrator"
        width="max-w-md"
      >
        {removeCandidate ? (
          <div className="space-y-4">
            <p className="text-body-sm text-on-surface-variant">
              Are you sure you want to remove{" "}
              <strong className="text-on-surface">
                {removeCandidate.email}
              </strong>
              ? Their admin session will be revoked immediately and they will no
              longer be able to sign in.
            </p>
            <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
              <Button
                variant="ghost"
                onClick={() => setRemoveCandidate(null)}
                disabled={saving}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => confirmRemoveAdmin(removeCandidate)}
                className="cursor-pointer"
              >
                {saving ? "Removing…" : "Yes, Remove Admin"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
