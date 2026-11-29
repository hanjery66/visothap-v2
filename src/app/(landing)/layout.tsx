"use client";

import React, { useEffect, Suspense, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { trpc } from "@/app/_trpc/client";
import type { GeneralSettings } from "@/types";
import { LandingScaleProvider } from "@/components/landing-scale-context";

function LandingHeaderAndNav({
  settings,
  scale,
  containerRef,
  overlayEl,
}: {
  settings: GeneralSettings | undefined;
  scale: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  overlayEl: HTMLDivElement | null;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Fetch nav labels from DB (auto-seeded on first request)
  const { data: dbNavLabels } = trpc.getNavLabels.useQuery();

  // Sync current query param 'table'
  const tableParam = searchParams.get("table");

  // Fall back to static defaults while loading
  const STATIC_NAVIGATIONS: { label: string; value: string }[] = [
    { label: "Xổ Số Trực Tiếp", value: "all" },
    { label: "Sổ Kết Quả Miền Đông", value: "first" },
    { label: "Sổ Kết Quả Miền Trung", value: "second" },
    { label: "Sổ Kết Quả Miền Nam", value: "third" },
    { label: "Sổ Kết Quả Miền Bắc", value: "fourth" },
  ];

  const navigations = dbNavLabels
    ? dbNavLabels.filter((n: { enabled: boolean }) => n.enabled)
    : STATIC_NAVIGATIONS;

  const topSentinelRef = useRef<HTMLDivElement>(null);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [isSticky, setIsSticky] = useState(false);
  const [navTop, setNavTop] = useState(0);

  useEffect(() => {
    const navEl = navRef.current;
    const containerEl = containerRef.current;
    if (!navEl || !containerEl || scale >= 1) return;

    const updateNavTop = () => {
      const top = navEl.getBoundingClientRect().top - containerEl.getBoundingClientRect().top;
      setNavTop((prev) => (Math.abs(prev - top) < 0.5 ? prev : top));
    };

    const observer = new ResizeObserver(updateNavTop);
    observer.observe(navEl);
    observer.observe(containerEl);
    window.addEventListener("resize", updateNavTop);
    updateNavTop();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateNavTop);
    };
  }, [scale, containerRef, settings?.fullLogo]);

  useEffect(() => {
    let stuck = false;

    const checkSticky = () => {
      const topSentinel = topSentinelRef.current;
      const bottomSentinel = bottomSentinelRef.current;
      if (!topSentinel || !bottomSentinel) return;

      const topRect = topSentinel.getBoundingClientRect();
      const bottomRect = bottomSentinel.getBoundingClientRect();

      if (!stuck) {
        if (bottomRect.top <= 0) {
          stuck = true;
          setIsSticky(true);
        }
      } else if (topRect.top >= 0) {
        stuck = false;
        setIsSticky(false);
      }
    };

    window.addEventListener("scroll", checkSticky, { passive: true });
    window.addEventListener("resize", checkSticky);
    checkSticky();

    return () => {
      window.removeEventListener("scroll", checkSticky);
      window.removeEventListener("resize", checkSticky);
    };
  }, []);

  const handleNavClick = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());

    if (!value || value === "all" || value === "Thông Tin Kết Quả") {
      params.delete("table");
      params.delete("date");
    } else {
      params.set("table", value);
    }

    const queryString = params.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  };




  const navItems = (
    <ul className="flex flex-row w-full justify-between items-stretch">
      {(navigations as { label: string; value: string }[]).map((nav) => {
        const isHomeNav = !nav.value || nav.value === "all" || nav.value === "Thông Tin Kết Quả";
        const isSelected = !tableParam ? isHomeNav : (tableParam === nav.value || tableParam === nav.label);
        return (
          <li
            key={nav.value || nav.label}
            onClick={() => handleNavClick(nav.value)}
            className={`text-primary-foreground flex-1 text-center py-2 cursor-pointer text-xl md:text-base font-semibold transition-all duration-200 flex items-center justify-center gap-2 last:border-0 ${isSelected ? "bg-primary" : "text-primary! hover:bg-primary/10"}`}
          >
            {nav.label}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Top logo header */}
      <header className="mt-2 w-full">
        <div className="flex justify-between items-center w-full">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            {settings?.fullLogo && (
              <div className="relative h-12 w-auto max-w-50 sm:max-w-xs flex items-center">
                <Image
                  src={settings.fullLogo}
                  alt="Logo Header"
                  height={48}
                  width={200}
                  className="object-contain object-left h-12 w-auto"
                  unoptimized
                />
              </div>
            )
            }
          </Link>
        </div>
      </header>

      {/* Top sentinel: marks original top of navbar for seamless unstick when scrolling back up */}
      <div ref={topSentinelRef} className="h-px w-full mt-2 pointer-events-none" aria-hidden="true" />

      {/* Nav stays in normal flow; when scale >= 1 it uses native CSS sticky, when scale < 1 an untransformed sticky overlay takes over */}
      <nav
        ref={navRef}
        className={`border border-primary bg-background/70 backdrop-blur-xs z-50 rounded overflow-x-auto scrollbar-none w-full transition-shadow duration-200 ${
          scale >= 1 && isSticky
            ? "sticky top-0 animate-nav-slidedown shadow-md"
            : scale < 1 && isSticky
              ? "relative opacity-0 pointer-events-none"
              : "relative opacity-100"
        }`}
      >
        <div>{navItems}</div>
      </nav>

      {/* Untransformed native CSS sticky overlay inside containerRef so scroll-up re-attaches on the compositor with zero flick */}
      {scale < 1 &&
        overlayEl &&
        createPortal(
          <div className="absolute inset-0 z-50 pointer-events-none" style={{ paddingTop: navTop }}>
            <div className="sticky top-0 w-full">
              <div
                className="relative left-1/2"
                style={{
                  width: designWidth,
                  transform: `translateX(-50%) scale(${scale})`,
                  transformOrigin: "top center",
                }}
              >
                <div className="px-10 md:px-48 lg:px-52">
                  <nav
                    className={`border border-primary bg-background/70 backdrop-blur-xs rounded overflow-x-auto scrollbar-none w-full ${
                      isSticky
                        ? "opacity-100 animate-nav-slidedown shadow-md pointer-events-auto"
                        : "opacity-0 pointer-events-none"
                    }`}
                  >
                    <div>{navItems}</div>
                  </nav>
                </div>
              </div>
            </div>
          </div>,
          overlayEl
        )}

      {/* Bottom sentinel: triggers sticky slide-down only after navbar scrolls completely off-screen */}
      <div ref={bottomSentinelRef} className="h-px -mt-px w-full pointer-events-none" aria-hidden="true" />
    </>
  );
}

const designWidth = 1440

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: settings } = trpc.getGeneralSettings.useQuery();

  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [overlayEl, setOverlayEl] = useState<HTMLDivElement | null>(null);

  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;

    if (!container || !content) return;

    const update = () => {
      const availableWidth = container.clientWidth;

      const nextScale = Math.min(
        1,
        availableWidth / designWidth
      );

      setScale(nextScale);
      setHeight(content.offsetHeight);
    };

    const observer = new ResizeObserver(update);

    observer.observe(container);
    observer.observe(content);

    window.addEventListener("resize", update);

    update();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);


  return (
    <section className="flex-1 flex flex-col">

      <div
        ref={containerRef}
        className={scale < 1 ? "w-full overflow-clip relative" : "w-full overflow-x-clip"}
        style={scale < 1 ? { height: height * scale } : undefined}
      >
        <div
          ref={contentRef}
          style={
            scale < 1
              ? {
                  width: designWidth,
                  position: "absolute",
                  left: "50%",
                  transform: `translateX(-50%) scale(${scale})`,
                  transformOrigin: "top center",
                }
              : {
                  width: designWidth,
                  marginInline: "auto",
                }
          }
        >
          <LandingScaleProvider scale={scale} containerRef={containerRef} overlayEl={overlayEl}>
            <Suspense>
              <section className="px-10 md:px-48 lg:px-52 ">
                <LandingHeaderAndNav
                  settings={settings}
                  scale={scale}
                  containerRef={containerRef}
                  overlayEl={overlayEl}
                />
                <main className="flex-1 py-6">
                  {children}
                </main>
              </section>
            </Suspense>
          </LandingScaleProvider>

        </div>

        {scale < 1 && (
          <div ref={setOverlayEl} className="absolute inset-0 pointer-events-none" />
        )}
      </div>

      {/* full-bleed breaks out of the body's  max-width → true full viewport width */}
      <div className="bg-primary text-primary-foreground w-full mt-auto">
        <div className="flex items-center justify-between gap-4 py-3 md:py-6 px-4">
          <div
            className="text-[11px] md:text-base"
            dangerouslySetInnerHTML={{
              __html:
                settings?.leftFooterContent ||
                "<p>© 2026 VISOTHAP. All rights reserved.</p>",
            }}
          />
          <div
            className="text-[11px] md:text-base font-medium text-right"
            dangerouslySetInnerHTML={{
              __html:
                settings?.rightFooterContent ||
                "<p>Contact: info@visothap.net | Hotline: 1900 6868</p>",
            }}
          />
        </div>
      </div>
    </section>
  );
}
