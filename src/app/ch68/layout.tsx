"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { trpc } from "@/app/_trpc/client";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { Toaster } from "sonner";
import {
  BarChart2,
  Image as ImageIcon,
  Settings,
  User,
  LogOut,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionState = authClient.useSession();
  const session = sessionState.data;
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);

  const { data: settings } = trpc.getGeneralSettings.useQuery();
  const [loggingOut, setLoggingOut] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    console.log("sessionState:", sessionState);
    // Only set initialLoadComplete to true when we've definitely loaded the session
    // (either data exists OR there's an error)
    if (sessionState.data !== undefined || sessionState.error) {
      console.log("Setting initialLoadComplete to true");
      setInitialLoadComplete(true);
    }
  }, [sessionState.data, sessionState.error]);

  const handleSignOut = async () => {
    setLoggingOut(true);
    authClient
      .signOut({
        fetchOptions: {
          onSuccess: () => {
            setShowSignOutDialog(false);
            router.refresh();
            router.replace("/ch68/login");
          },
          onError: () => {
            setLoggingOut(false);
          },
        },
      })
      .finally(() => {
        setLoggingOut(false);
      });
  };

  type Menu = {
    title: string;
    description: string
    href: string;
    icon: React.ReactNode;
  }

  const menus: Menu[] = [
    {
      title: "Lottery Numbers",
      description: "Create and manage lottery numbers.",
      href: "/ch68",
      icon: <BarChart2 className="h-4 w-4" />,
    },
    {
      title: "Advertisements",
      description: "Manage advertisements.",
      href: "/ch68/advertisement",
      icon: <ImageIcon className="h-4 w-4" />,
    },
    {
      title: "General Settings",
      description: "Manage general settings.",
      href: "/ch68/general",
      icon: <Settings className="h-4 w-4" />,
    },
    {
      title: "Admin Profile",
      description: "Manage ch68 profile.",
      href: "/ch68/profile",
      icon: <User className="h-4 w-4" />,
    },
  ];


  const isMenuActive = (href: string) =>
    href === "/ch68"
      ? pathname === "/ch68" || pathname === "/ch68/"
      : pathname.startsWith(href);

  const activeMenu = menus.find((m) => isMenuActive(m.href));

  const renderSidebarItem = (
    href: string,
    label: string,
    icon: React.ReactNode,
  ) => {
    const isActive = isMenuActive(href);

    return (
      <Button
        asChild
        key={href}
        variant={isActive ? "default" : "ghost"}
        className={`w-full justify-start gap-2.5 h-10 px-3 rounded-lg text-sm font-medium transition-all ${
          isActive
            ? "shadow-xs shadow-primary/20"
            : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/80"
        }`}
      >
        <Link href={href}>
          {icon}
          <span>{label}</span>
        </Link>
      </Button>
    );
  };

  if (pathname === "/ch68/login") {
    return (
      <div className="min-h-screen w-full flex items-center justify-center">
        {children}
      </div>
    );
  }

  // Loading session
  if (!initialLoadComplete) {
    return (
      <div className="min-h-screen bg-zinc-50/70 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="text-xs font-medium text-zinc-500">
            Authenticating...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50/70">
      <Toaster theme="dark" closeButton position="top-right" richColors />

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-6 min-h-screen">
        {/* ── TOP HEADER BAR ── */}
        <header className="sticky top-4 z-50 bg-white/90 backdrop-blur-md flex items-center justify-between px-5 sm:px-6 py-3 border border-zinc-200/80 shadow-xs rounded-xl">
          {/* Left: Logo + brand name */}
          <Link href="/" className="flex items-center gap-3 shrink-0">
            {settings?.fullLogo ? (
              <div className="relative h-8 w-auto max-w-44 flex items-center">
                <Image
                  src={settings.fullLogo}
                  alt="Full Logo"
                  height={32}
                  width={160}
                  className="object-contain object-left h-8 w-auto"
                  unoptimized
                />
              </div>
            ) : (
              <span className="font-bold tracking-tight text-primary text-base">
                Admin Panel
              </span>
            )}
          </Link>

          {/* Right: Sign out */}
          <Button
            variant="default"
            size="sm"
            disabled={loggingOut}
            onClick={() => setShowSignOutDialog(true)}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold shadow-xs shadow-primary/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>

          <ConfirmDialog
            open={showSignOutDialog}
            onOpenChange={setShowSignOutDialog}
            title="Sign Out"
            description="Are you sure you want to sign out? You will need to log in again to access the admin panel."
            confirmText="Sign Out"
            loadingText="Signing out..."
            loading={loggingOut}
            onConfirm={handleSignOut}
          />
        </header>

        {/* ── BODY (sidebar + content) ── */}
        <main className="flex-1">
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* SIDEBAR NAVIGATION PANEL */}
            <aside className="w-full lg:w-60 bg-white border border-zinc-200/80 shadow-xs rounded-xl p-3 flex flex-col gap-1 shrink-0 lg:sticky lg:top-24">
              <span className="text-[11px] font-semibold text-zinc-400 mb-1 px-2.5 pt-1 tracking-wider uppercase">
                Management
              </span>
              {menus.map((menu) => renderSidebarItem(menu.href, menu.title, menu.icon))}
            </aside>

            {/* MAIN DYNAMIC CONTENT WORKSPACE */}
            <Card className="flex-1 w-full min-w-0 bg-white border-zinc-200/80 rounded-xl shadow-xs min-h-[540px]">
              <CardHeader className="border-b border-zinc-100 px-6 py-5 mb-6">
                <CardTitle className="text-xl font-semibold text-zinc-900">
                  {activeMenu?.title}
                </CardTitle>
                <CardDescription className="text-sm text-zinc-500 mt-1">
                  {activeMenu?.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-6 pt-0">
                {children}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
