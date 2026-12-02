"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { relativeDate } from "@/lib/admin/format";
import type {
  AdminRole,
  AdminSettings,
  AdminView,
  InvitedAdminSummary,
} from "@/lib/admin/types";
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
} from "./ui";

export default function SettingsView({
  data,
  currentAdmin,
}: {
  data: AdminView;
  currentAdmin: { email: string; role: AdminRole };
}) {
  const router = useRouter();
  const isOwner = currentAdmin.role === "owner";

  const [settings, setSettings] = useState<AdminSettings>(data.settings);
  const [adminEmail, setAdminEmail] = useState(currentAdmin.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);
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

  function saveSettings() {
    setMessage(null);
    startSaving(async () => {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setMessage(
        response.ok
          ? { text: "Store settings saved." }
          : { text: body?.error ?? "Could not save settings.", error: true },
      );
      if (response.ok) router.refresh();
    });
  }

  function saveAccount() {
    setMessage(null);
    startSaving(async () => {
      const response = await fetch("/api/admin/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          currentPassword,
          newPassword: newPassword || undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (response.ok) {
        setMessage({ text: "Admin account updated." });
        setCurrentPassword("");
        setNewPassword("");
        router.refresh();
      } else {
        setMessage({
          text: body?.error ?? "Could not update the admin account.",
          error: true,
        });
      }
    });
  }

  function sendInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOwner) return;
    setMessage(null);
    setRecentInvite(null);

    startSaving(async () => {
      const response = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          name: inviteName.trim() || undefined,
          temporaryPassword: invitePassword.trim() || undefined,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        admin?: InvitedAdminSummary;
        temporaryPassword?: string;
        emailSent?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !body?.admin || !body?.temporaryPassword) {
        setMessage({
          text: body?.error ?? "Could not invite administrator.",
          error: true,
        });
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
      setMessage({
        text: body.emailSent
          ? `Invitation emailed to ${body.admin.email}.`
          : `Admin account created for ${body.admin.email}. Share their temporary login credentials below.`,
      });
      router.refresh();
    });
  }

  function confirmRemoveAdmin(target: InvitedAdminSummary) {
    if (!isOwner) return;
    setMessage(null);
    startSaving(async () => {
      const response = await fetch(`/api/admin/team/${target.id}`, {
        method: "DELETE",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setMessage({
          text: body?.error ?? "Could not remove invited administrator.",
          error: true,
        });
        return;
      }
      setRemoveCandidate(null);
      setMessage({
        text: `${target.email} was removed and their admin access has been revoked.`,
      });
      router.refresh();
    });
  }

  async function copyInviteCredentials() {
    if (!recentInvite) return;
    const text = `SmartMushroom Admin Console\nLogin: ${window.location.origin}/admin/login\nEmail: ${recentInvite.email}\nTemporary Password: ${recentInvite.temporaryPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Configure your store details, notifications, administrator account, and team access."
      />

      {message ? (
        <p
          className={`mb-4 rounded-xl px-4 py-3 text-body-sm font-medium ${
            message.error
              ? "bg-error-container text-on-error-container"
              : "bg-primary-fixed text-on-primary-fixed"
          }`}
        >
          {message.text}
        </p>
      ) : null}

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
                        Invited {relativeDate(member.invitedAt)} by{" "}
                        {member.invitedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Pill tone="neutral">Invited Admin</Pill>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setRemoveCandidate(member)}
                        title={`Remove ${member.email}`}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-error/35 px-3 text-xs font-semibold text-error transition-colors hover:bg-error-container/50 disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                        Remove
                      </button>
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
