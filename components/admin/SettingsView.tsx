"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, Save, ShieldCheck, Store } from "lucide-react";
import type { AdminSettings, AdminView } from "@/lib/admin/types";
import {
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  SectionTitle,
  Toggle,
} from "./ui";

export default function SettingsView({ data }: { data: AdminView }) {
  const router = useRouter();
  const [settings, setSettings] = useState<AdminSettings>(data.settings);
  const [adminEmail, setAdminEmail] = useState(data.admin.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, startSaving] = useTransition();

  function saveSettings() {
    setMessage(null);
    startSaving(async () => {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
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
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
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

  return (
    <>
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Configure your store details, alerts and the single administrator account."
      />

      {message ? (
        <p
          className={`mb-4 rounded-xl px-3 py-2.5 text-body-sm ${
            message.error
              ? "bg-error-container text-on-error-container"
              : "bg-primary-fixed text-on-primary-fixed"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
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
                  setSettings({ ...settings, supportEmail: event.target.value })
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
                    setSettings({ ...settings, currency: event.target.value.toUpperCase() })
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
                onChange={(value) => setSettings({ ...settings, orderNotifications: value })}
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
                onChange={(value) => setSettings({ ...settings, newsletterDigest: value })}
              />
            </div>
            <div className="flex justify-end border-t border-outline-variant/60 pt-4">
              <Button variant="primary" onClick={saveSettings} disabled={saving}>
                <Save size={16} />
                {saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Administrator account"
            subtitle="There is only one admin for this store"
            action={<ShieldCheck size={18} className="text-outline" />}
          />
          <div className="space-y-5 p-6">
            <div className="rounded-lg bg-primary p-4 text-on-primary">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-on-primary/12">
                  <KeyRound size={18} />
                </span>
                <div>
                  <p className="text-label-sm text-on-primary/65">Current admin</p>
                  <p className="font-label-md">{data.admin.email}</p>
                </div>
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
              Credentials are stored as a scrypt hash in the local admin data file.
              Set ADMIN_EMAIL and ADMIN_PASSWORD in production to control the initial
              account.
            </p>
            <div className="flex justify-end border-t border-outline-variant/60 pt-4">
              <Button variant="primary" onClick={saveAccount} disabled={saving}>
                <Save size={16} />
                {saving ? "Saving…" : "Update account"}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
