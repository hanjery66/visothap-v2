"use client";

import dayjs from "dayjs";
import { LocationData, Prize } from "@/lib/mockData";
import { formatDisplayDateTime, handleCleanTableCopy } from "@/lib/utils";
import { DEFAULT_LOTTERY_DISPLAY_SETTINGS, LotteryDisplayConfig } from "@/lib/lottery-display";
import { trpc } from "@/app/_trpc/client";
import { RollingDigits } from "@/components/RollingDigits";
import { computeCellDrawStatus } from "@/lib/lottery-cell-status";
import { DigitSpinner } from "@/components/DigitSpinner";
import { useLiveTicker } from "@/hooks/use-live-ticker";
import { LAYOUT_ONE_DIGIT_LENGTHS } from "@/lib/lottery-constants";

interface LotteryTableLayoutOneProps {
  periodData: any;
  dateParam: string;
  displayConfig?: Partial<LotteryDisplayConfig>;
}

// Prizes with subtle light gray background matching standard reference table (G7, G5, G3, G1)
const LIGHT_BG_PRIZE_KEYS = new Set(["gSeven", "gFive", "gThree", "gOne"]);

export function LotteryTableLayoutOne({
  periodData,
  dateParam,
  displayConfig: propDisplayConfig,
}: LotteryTableLayoutOneProps) {
  const currentMoment = useLiveTicker(1000);
  const { data: displaySettings } = trpc.getLotteryDisplaySettings.useQuery(undefined, {
    enabled: !propDisplayConfig,
  });

  const effectiveSettings = propDisplayConfig ?? displaySettings;
  const displayConfig: LotteryDisplayConfig = {
    splashSecondsBefore: effectiveSettings?.splashSecondsBefore ?? DEFAULT_LOTTERY_DISPLAY_SETTINGS.splashSecondsBefore,
    spinnerSecondsBeforeSplash: effectiveSettings?.spinnerSecondsBeforeSplash ?? DEFAULT_LOTTERY_DISPLAY_SETTINGS.spinnerSecondsBeforeSplash,
    cellSplashDurationSeconds: effectiveSettings?.cellSplashDurationSeconds ?? DEFAULT_LOTTERY_DISPLAY_SETTINGS.cellSplashDurationSeconds,
    cellPauseIntervalSeconds: effectiveSettings?.cellPauseIntervalSeconds ?? DEFAULT_LOTTERY_DISPLAY_SETTINGS.cellPauseIntervalSeconds,
  };

  if (!periodData || !periodData.data || periodData.data.length === 0)
    return null;
  const locations = periodData.data as LocationData[];

  const getPrizesMeta = () => {
    const list: { key: string; label: string }[] = [];
    list.push({ key: "gEight", label: "Gi 8" });
    list.push({ key: "gSeven", label: "Gi 7" });
    for (let i = 1; i <= 3; i++)
      list.push({ key: "gSix", label: `Gi 6 (${i})` });
    list.push({ key: "gFive", label: "Gi 5" });
    for (let i = 1; i <= 7; i++)
      list.push({ key: "gFour", label: `Gi 4 (${i})` });
    for (let i = 1; i <= 2; i++)
      list.push({ key: "gThree", label: `Gi 3 (${i})` });
    list.push({ key: "gTwo", label: "Gi 2" });
    list.push({ key: "gOne", label: "Gi 1" });
    list.push({ key: "db", label: "Đ. B" });
    return list;
  };

  const getRowLabel = (key: string, defaultLabel: string) => {
    if (!periodData.prizeLabels || !Array.isArray(periodData.prizeLabels)) {
      return defaultLabel;
    }
    const list = getPrizesMeta();
    const idx = list.findIndex((item) => item.key === key);
    if (idx !== -1 && periodData.prizeLabels[idx]) {
      let label = periodData.prizeLabels[idx];
      if (["gSix", "gFour", "gThree"].includes(key)) {
        label = label.replace(/\s*\(\d+\)$/, "");
      }
      return label;
    }
    return defaultLabel;
  };

  const rows = [
    {
      key: "gEight",
      label: getRowLabel("gEight", "Gi 8"),
      color: "text-red-600 font-semibold text-[46px] md:text-[40px]",
    },
    {
      key: "gSeven",
      label: getRowLabel("gSeven", "Gi 7"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gSix",
      label: getRowLabel("gSix", "Gi 6"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gFive",
      label: getRowLabel("gFive", "Gi 5"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gFour",
      label: getRowLabel("gFour", "Gi 4"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gThree",
      label: getRowLabel("gThree", "Gi 3"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gTwo",
      label: getRowLabel("gTwo", "Gi 2"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "gOne",
      label: getRowLabel("gOne", "Gi 1"),
      color: "text-zinc-800 text-[24px] md:text-[19px] font-semibold",
    },
    {
      key: "db",
      label: getRowLabel("db", "Đ. B"),
      color: "text-red-600 font-semibold text-[34px] md:text-[28px] py-1",
    },
  ];

  const formattedName = periodData.name
    .toUpperCase()
    .replace("SỔ KẾT QUẢ", "KẾT QUẢ XỔ SỐ");

  const drawDateTimeLabel = formatDisplayDateTime(
    dateParam,
    periodData.displayNumber,
    "hh:mm A - DD/MM/YYYY"
  );

  return (
    <div
      onCopy={handleCleanTableCopy}
      className="rounded shadow-md overflow-hidden transition-all hover:shadow-lg"
    >
      {/* Banner */}
      <div className="bg-primary text-primary-foreground font-bold text-center flex flex-row justify-center items-center gap-1.5 uppercase py-1.5 px-2 text-[17px] md:text-base whitespace-nowrap">
        <span className="font-kantum text-[19px] md:text-lg">{drawDateTimeLabel}</span>
        <span>{formattedName}</span>
      </div>

      <div className="w-full overflow-hidden">
        <div
          className="grid w-full"
          style={{
            gridTemplateColumns: `20% repeat(${locations.length}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${2 + rows.length}, auto)`,
          }}
        >
          {/* ── Label column (not selectable) ── */}
          <div
            className="row-span-full grid grid-rows-subgrid min-w-0 border-r border-zinc-200"
            style={{ userSelect: "none" }}
          >
            <div className="flex items-center justify-center capitalize font-semibold text-[21px] md:text-lg border-b border-zinc-200 text-center py-1">
              {dayjs(dateParam).format("dddd")}
            </div>
            <div className="flex items-center justify-center font-semibold text-[21px] md:text-lg border-b border-zinc-200 text-center py-1">
              {formatDisplayDateTime(dateParam, undefined, "DD/MM/YYYY")}
            </div>
            {rows.map((row) => {
              const isLightBg = LIGHT_BG_PRIZE_KEYS.has(row.key);
              return (
                <div
                  key={row.key}
                  className={`flex items-center justify-center font-medium text-muted-foreground text-xl md:text-base border-b border-zinc-200 last:border-b-0 ${isLightBg ? "bg-muted/50" : ""
                    }`}
                >
                  {row.label}
                </div>
              );
            })}
          </div>

          {/* ── One div per location — selection is contained to each ── */}
          {locations.map((loc, colIdx) => (
            <div
              key={colIdx}
              className="row-span-full grid grid-rows-subgrid min-w-0 border-r border-zinc-200 last:border-r-0"
            >
              {/* Header row 1 */}
              <div className="flex items-center justify-center capitalize text-black font-semibold text-[21px] md:text-lg border-b border-zinc-200 text-center py-1">
                {loc.location}
              </div>
              {/* Header row 2 */}
              <div className="flex items-center justify-center text-black font-semibold text-[21px] md:text-lg border-b border-zinc-200 text-center uppercase py-1">
                {loc.code}
              </div>

              {(() => {
                // Collect all prizes for this column in order so we can check
                // whether a previous slot is still waiting for its value.
                const allColumnPrizes: { pz: Prize; expectedLength: number }[] = [];
                rows.forEach((row) => {
                  const prizes = (loc[row.key] as Prize[]) || [];
                  const expectedLength = LAYOUT_ONE_DIGIT_LENGTHS[row.key] ?? 5;
                  if (prizes.length > 0) {
                    prizes.forEach((pz) => allColumnPrizes.push({ pz, expectedLength }));
                  }
                });

                let localSlotIndex = 0;
                return rows.map((row) => {
                  const prizes = (loc[row.key] as Prize[]) || [];
                  const expectedLength = LAYOUT_ONE_DIGIT_LENGTHS[row.key] ?? 5;
                  const isLightBg = LIGHT_BG_PRIZE_KEYS.has(row.key);

                  return (
                    <div
                      key={row.key}
                      className={`flex flex-col items-center justify-center border-b border-zinc-200 last:border-b-0 text-center leading-none space-y-0 ${row.color} ${isLightBg ? "bg-muted/50" : ""
                        }`}
                    >
                      {prizes.length > 0 ? (
                        prizes.map((pz, idx) => {
                          const slotIdx = localSlotIndex++;
                          const len = pz.value ? pz.value.length : expectedLength;

                          // All columns reveal simultaneously at the same time (row-by-row)
                          const cellStatus = computeCellDrawStatus(
                            dateParam,
                            periodData?.displayNumber,
                            0,
                            slotIdx,
                            displayConfig,
                            currentMoment,
                            periodData?.showTableTime,
                            periodData?.splashDelaySeconds,
                            loc.updatedAt,
                          );


                          // Stage 3 — Reveal the real number (timing cleared AND value ready)
                          if (cellStatus === "done" && pz.value) {
                            return (
                              <div
                                key={idx}
                                className="hover:bg-[#fbebd7] w-full cursor-pointer leading-none py-1 h-[1.3em] flex items-center justify-center"
                              >
                                {pz.value}
                              </div>
                            );
                          }

                          // Check if any previous prize in this column is still waiting for its value
                          const anyPreviousMissingValue = allColumnPrizes
                            .slice(0, slotIdx)
                            .some((entry) => !entry.pz.value);

                          // Stage 1 — Not yet time for this slot's splash OR previous slot has no number yet (keep spinning)
                          if (cellStatus === "pending" || anyPreviousMissingValue) {
                            return (
                              <div
                                key={idx}
                                className="hover:bg-[#fbebd7] w-full cursor-pointer leading-none flex items-center justify-center py-1 h-[1.3em] overflow-hidden"
                              >
                                {Array.from({ length: expectedLength }).map((__, d) => (
                                  <DigitSpinner key={d} className="my-0.5 h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                ))}
                              </div>
                            );
                          }

                          // Stage 2 — All previous slots have numbers; this slot actively splashes
                          return (
                            <div
                              key={idx}
                              className="hover:bg-[#fbebd7] w-full cursor-pointer leading-none py-1 h-[1.3em] flex items-center justify-center"
                            >
                              <RollingDigits length={len} />
                            </div>
                          );
                        })
                      ) : (
                        <span className="hover:bg-[#fbebd7] w-full cursor-pointer font-normal py-1 h-[1.3em] flex items-center justify-center">--</span>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
