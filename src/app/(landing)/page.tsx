"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSearchParams, useRouter } from "next/navigation";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { LotteryState } from "@/lib/mockData";
import { trpc } from "@/app/_trpc/client";
import { LotteryTableLayoutOne } from "@/components/LotteryTableLayoutOne";
import { LotteryTableLayoutTwo } from "@/components/LotteryTableLayoutTwo";
import AdsCard from "./_component/ads-card";
import { Ads } from "@/db/schema";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AdFromQuery } from "@/types";
import { useLandingScale } from "@/components/landing-scale-context";

dayjs.locale("vi");

export default function LandingPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { scale, containerRef, overlayEl } = useLandingScale();

  const rightColRef = useRef<HTMLDivElement>(null);
  const calSlotRef = useRef<HTMLDivElement>(null);
  const calCardRef = useRef<HTMLDivElement>(null);
  const [calBounds, setCalBounds] = useState({
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    colBottom: 0,
  });

  const useOverlaySticky = scale < 1 && Boolean(overlayEl) && calBounds.height > 0;

  useEffect(() => {
    const slot = calSlotRef.current;
    const col = rightColRef.current;
    const container = containerRef.current;
    if (!slot || !col || !container || scale >= 1) return;

    const updateBounds = () => {
      const containerRect = container.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const colRect = col.getBoundingClientRect();
      const height = calCardRef.current?.offsetHeight || slot.offsetHeight;
      const width = slot.offsetWidth;
      const top = slotRect.top - containerRect.top;
      const left = slotRect.left - containerRect.left;
      const colBottom = colRect.bottom - containerRect.top;

      setCalBounds((prev) => {
        if (
          Math.abs(prev.top - top) < 0.5 &&
          Math.abs(prev.left - left) < 0.5 &&
          Math.abs(prev.colBottom - colBottom) < 0.5 &&
          prev.width === width &&
          prev.height === height
        ) {
          return prev;
        }
        return { top, left, width, height, colBottom };
      });
    };

    const observer = new ResizeObserver(updateBounds);
    observer.observe(container);
    observer.observe(col);
    observer.observe(slot);
    if (calCardRef.current) observer.observe(calCardRef.current);

    window.addEventListener("resize", updateBounds);
    updateBounds();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, [scale, containerRef, useOverlaySticky]);

  // Query draw schedule & display settings to determine dynamic default date
  // const { data: schedule } = trpc.getLotterySchedule.useQuery();
  const { data: displaySettings } = trpc.getLotteryDisplaySettings.useQuery();

  const todayStr = dayjs().format("YYYY-MM-DD");

  const explicitDate = searchParams.get("date");
  // If a future date is requested, since we are not there yet, fallback to today
  const isFutureDate = explicitDate
    ? dayjs(explicitDate).isAfter(dayjs(todayStr), "day")
    : false;
  const selectedDateStr = explicitDate && !isFutureDate ? explicitDate : todayStr;
  const tableParam = searchParams.get("table");
  const isAllSessions = !tableParam || tableParam === "all" || tableParam === "Thông Tin Kết Quả";

  const queryDate = selectedDateStr;

  // Query lottery data from DB (refetch every 5 seconds for live sync)
  const { data: lottery, isLoading: isLotteryLoading } = trpc.getLotteryByDate.useQuery(
    { date: queryDate },
    {
      refetchInterval: 5_000,
    },
  ) as { data: LotteryState | null | undefined; isLoading: boolean };

  const activeDate = lottery?.date || selectedDateStr;

  const [calendarDate, setCalendarDate] = useState(dayjs(selectedDateStr));

  useEffect(() => {
    if (selectedDateStr) {
      setCalendarDate(dayjs(selectedDateStr));
    }
  }, [selectedDateStr]);

  // Query advertisements from database
  const { data: ads = [] } = trpc.getAdvertisements.useQuery();

  // Group ads by position
  const adsByPosition = useMemo(() => {
    const activeAds = ads.filter((ad: AdFromQuery) => ad.status);
    return activeAds.reduce(
      (acc: { Left: Ads[]; Right: Ads[]; Center: Ads[] }, ad: AdFromQuery) => {
        const pos = ad.position as keyof typeof acc;
        acc[pos].push(ad as unknown as Ads);
        return acc;
      },
      { Left: [], Right: [], Center: [] } as {
        Left: Ads[];
        Right: Ads[];
        Center: Ads[];
      },
    );
  }, [ads]);

  // Update URL on calendar selection
  const handleDateSelect = (date: dayjs.Dayjs) => {
    if (date.isAfter(dayjs(todayStr), "day")) return;
    setCalendarDate(date);
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", date.format("YYYY-MM-DD"));
    router.push(`/?${params.toString()}`);
  };

  // Check which tables are matching the search/table param filters
  const shouldRenderPeriod = (periodKey: string, periodName: string) => {
    if (isAllSessions) return true;
    const target = tableParam?.toLowerCase().trim() || "";
    if (target === periodKey) return true;
    const period = periodName.toLowerCase().trim();
    const lastWord = target.split(" ").pop() || "";
    return period.includes(target) || target.includes(period) || period.includes(lastWord);
  };

  // Build high-performance custom responsive calendar
  const renderCalendar = () => {
    const startOfMonth = calendarDate.startOf("month");
    const endOfMonth = calendarDate.endOf("month");
    // Monday-first offset: Mon=0, Tue=1, ..., Sun=6
    const startDay = (startOfMonth.day() + 6) % 7;
    const daysInMonth = calendarDate.daysInMonth();

    // Days grid array
    const days = [];
    for (let i = 0; i < startDay; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(calendarDate.date(i));
    }

    const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

    const calendarCard = (
      <div
        ref={calCardRef}
        className="relative bg-white rounded p-3 shadow-md select-none before:content-[''] before:absolute before:-top-4 before:inset-x-0 before:h-4 before:bg-background before:pointer-events-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <button
            onClick={() => setCalendarDate((prev) => prev.subtract(1, "month"))}
            className="p-1 hover:bg-zinc-100 rounded text-zinc-600 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-normal text-lg md:text-sm capitalize text-zinc-800">
            {calendarDate.format("MMMM, YYYY")}
          </span>
          <button
            onClick={() => setCalendarDate((prev) => prev.add(1, "month"))}
            className="p-1 hover:bg-zinc-100 rounded text-zinc-600 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Weekdays */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center font-normal text-zinc-500 text-base md:text-xs mb-1.5">
          {weekdays.map((w) => (
            <div key={w} className="py-0.5">
              {w}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {days.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="aspect-square w-full" />;

            const isSelected = day.format("YYYY-MM-DD") === selectedDateStr;
            const isToday = day.format("YYYY-MM-DD") === todayStr;
            const isFuture = day.isAfter(dayjs(todayStr), "day");

            return (
              <button
                key={day.toString()}
                onClick={() => !isFuture && handleDateSelect(day)}
                disabled={isFuture}
                className={`aspect-square w-full h-auto text-lg md:text-sm font-normal rounded transition-all flex items-center justify-center p-0 ${isFuture ? "cursor-not-allowed text-zinc-400 hover:bg-transparent" : "cursor-pointer"
                  } ${isSelected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : isToday
                      ? "bg-red-50 text-primary border border-primary/50"
                      : isFuture
                        ? ""
                        : "hover:bg-zinc-100 text-zinc-700"
                  }`}
              >
                {day.date()}
              </button>
            );
          })}
        </div>
      </div>
    );

    return (
      <>
        <div
          ref={calSlotRef}
          className={scale >= 1 ? "sticky top-13.5 z-40" : "relative z-40"}
          style={useOverlaySticky ? { height: calBounds.height } : undefined}
        >
          {!useOverlaySticky && calendarCard}
        </div>

        {useOverlaySticky &&
          overlayEl &&
          createPortal(
            <div
              className="absolute inset-x-0 z-40 pointer-events-none"
              style={{
                top: calBounds.top,
                height: Math.max(calBounds.height * scale, calBounds.colBottom - calBounds.top),
              }}
            >
              <div
                className="sticky"
                style={{
                  top: 54 * scale,
                  marginLeft: calBounds.left,
                  width: calBounds.width * scale,
                  height: calBounds.height * scale,
                }}
              >
                <div
                  style={{
                    width: calBounds.width,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                  }}
                  className="pointer-events-auto"
                >
                  {calendarCard}
                </div>
              </div>
            </div>,
            overlayEl
          )}
      </>
    );
  };

  return (
    <div className="grid grid-cols-[320px_1fr_320px] md:grid-cols-[210px_1fr_210px] gap-14 md:gap-8 items-start w-full">
      {/* LEFT AD COLUMN */}
      <div className="flex flex-col gap-4">
        {adsByPosition.Left && adsByPosition.Left.length > 0 ? (
          adsByPosition.Left.map((ad: Ads) => (
            <AdsCard key={ad.id} ad={ad} className="w-full shrink-0" />
          ))
        ) : (
          <div className="h-60 w-full p-4 bg-white  flex items-center justify-center text-center text-xs text-zinc-400 font-medium shrink-0">
            Left
          </div>
        )}
      </div>

      {/* CENTER CONTENT COLUMN (stretches to fill space) */}
      <div className="flex flex-col gap-6 min-w-0">
        {isLotteryLoading && !lottery ? (
          <div className="rounded shadow-xs border border-zinc-100 p-8 text-center text-zinc-500 font-medium flex items-center justify-center gap-2">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
            Loading data...
          </div>
        ) : lottery ? (
          (() => {
            const tables: { key: string; component: React.ReactNode }[] = [];
            if (lottery.fourth && shouldRenderPeriod("fourth", lottery.fourth.name)) {
              tables.push({
                key: "fourth",
                component: (
                  <LotteryTableLayoutTwo
                    dateParam={activeDate}
                    periodData={lottery.fourth}
                    displayConfig={displaySettings}
                  />
                ),
              });
            }
            if (lottery.third && shouldRenderPeriod("third", lottery.third.name)) {
              tables.push({
                key: "third",
                component: (
                  <LotteryTableLayoutOne
                    dateParam={activeDate}
                    periodData={lottery.third}
                    displayConfig={displaySettings}
                  />
                ),
              });
            }
            if (lottery.second && shouldRenderPeriod("second", lottery.second.name)) {
              tables.push({
                key: "second",
                component: (
                  <LotteryTableLayoutOne
                    dateParam={activeDate}
                    periodData={lottery.second}
                    displayConfig={displaySettings}
                  />
                ),
              });
            }
            if (lottery.first && shouldRenderPeriod("first", lottery.first.name)) {
              tables.push({
                key: "first",
                component: (
                  <LotteryTableLayoutOne
                    dateParam={activeDate}
                    periodData={lottery.first}
                    displayConfig={displaySettings}
                  />
                ),
              });
            }

            const centerAds = adsByPosition.Center || [];

            if (tables.length === 0) {
              return (
                <div className="flex flex-col gap-6">
                  {centerAds[0] && (
                    <AdsCard key={centerAds[0].id} ad={centerAds[0]} sizes="640px" className="w-full shrink-0" />
                  )}
                  <div className="rounded shadow-xs border border-zinc-100 p-8 text-center text-zinc-500 font-medium">
                    No matching results table found.
                  </div>
                </div>
              );
            }

            return (
              <div className="flex flex-col gap-6">
                {tables.map((tbl, index) => (
                  <React.Fragment key={tbl.key}>
                    {centerAds[index] && (
                      <AdsCard
                        key={centerAds[index].id}
                        ad={centerAds[index]}
                        sizes="640px"
                        className="w-full shrink-0"
                      />
                    )}
                    {tbl.component}
                  </React.Fragment>
                ))}
              </div>
            );
          })()
        ) : (
          <div className="rounded shadow-xs border border-zinc-100 p-8 text-center text-zinc-500 font-medium">
            No lottery data available.
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Calendar + Ads */}
      <div ref={rightColRef} className="relative flex flex-col gap-4 self-stretch">
        {/* Interactive Calendar */}
        {renderCalendar()}

        {/* Right Advertisements */}
        <div className="flex flex-col gap-4 mt-4">
          {adsByPosition.Right && adsByPosition.Right.length > 0 ? (
            adsByPosition.Right.map((ad: Ads) => (
              <AdsCard key={ad.id} ad={ad} autoHeight className="w-full shrink-0" />
            ))
          ) : (
            <div className="h-60 w-full p-4 bg-white flex items-center justify-center text-center text-xs text-zinc-400 font-medium shrink-0">
              Right
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
