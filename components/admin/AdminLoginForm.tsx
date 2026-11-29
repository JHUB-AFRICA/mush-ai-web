"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Button, Input, Label } from "./ui";

export default function AdminLoginForm({
  demoEmail,
  demoPassword,
}: {
  demoEmail: string;
  demoPassword?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(demoEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "Could not sign in. Please try again.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-primary lg:flex lg:flex-col lg:justify-between">
        {/* Crisp background photo with green overlays matching Hero section */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/hero/hero-mushroom.jpg')" }}
        />
        {/* Green tint: strong on bottom/top for contrast while letting mushrooms show clearly */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-transparent to-primary/50" />

        <div className="relative z-10 flex items-center gap-3 p-10 text-on-primary">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/95 p-1.5 shadow-sm">
            <Image
              src="/smartmushroom_logo.png"
              alt="SmartMushroom Logo"
              width={32}
              height={32}
              className="h-8 w-auto object-contain"
            />
          </span>
          <div className="leading-tight">
            <p className="font-headline text-label-lg">SmartMushroom</p>
            <p className="text-label-sm text-on-primary/60">Admin console</p>
          </div>
        </div>
        <div className="relative z-10 max-w-lg p-10 text-on-primary">
          <p className="mb-3 text-label-sm uppercase tracking-[0.2em] text-primary-fixed-dim">
            Store operations
          </p>
          <h1 className="font-headline text-headline-xl leading-[1.1]">
            Everything happening in your mushroom business, in one place.
          </h1>
          <p className="mt-5 text-body-lg text-on-primary/70">
            Orders, products, customers and conversations with the same calm,
            earthy design language as your storefront.
          </p>
        </div>
        <p className="relative z-10 p-10 text-label-sm text-on-primary/45">
          © {new Date().getFullYear()} SmartMushroom. All rights reserved.
        </p>
      </div>

      <div className="flex flex-col bg-background px-5 py-8 sm:px-10 lg:px-14">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 text-label-md text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft size={16} />
          Back to store
        </Link>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <span className="grid size-10 place-items-center rounded-xl bg-white p-1 shadow-sm border border-outline-variant">
                <Image
                  src="/smartmushroom_logo.png"
                  alt="SmartMushroom Logo"
                  width={28}
                  height={28}
                  className="h-7 w-auto object-contain"
                />
              </span>
              <p className="font-headline text-headline-sm">SmartMushroom Admin</p>
            </div>

            <p className="text-label-sm uppercase tracking-[0.18em] text-outline">
              Secure access
            </p>
            <h2 className="mt-2 font-headline text-headline-lg text-on-surface">
              Sign in to your workspace
            </h2>
            <p className="mt-2 text-body-sm text-on-surface-variant">
              This console is private. Use the single administrator account to
              continue.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <Label htmlFor="email">Admin email</Label>
                <div className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute left-3 top-3 text-outline"
                  />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="pl-10"
                    placeholder="admin@smartmushroom.co.ke"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <LockKeyhole
                    size={17}
                    className="pointer-events-none absolute left-3 top-3 text-outline"
                  />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="px-10"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-2.5 text-outline hover:text-on-surface"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl bg-error-container px-3 py-2.5 text-body-sm text-on-error-container"
                >
                  {error}
                </p>
              ) : null}

              <Button type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
