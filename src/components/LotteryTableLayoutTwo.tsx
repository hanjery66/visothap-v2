"use client";

import { useMemo } from "react";
import dayjs from "dayjs";
import { LocationData, Prize } from "@/lib/mockData";
import { formatDisplayDateTime, handleCleanTableCopy } from "@/lib/utils";
import { DEFAULT_LOTTERY_DISPLAY_SETTINGS } from "@/lib/lottery-display";
import { trpc } from "@/app/_trpc/client";
import { DigitSpinner } from "@/components/DigitSpinner";
import { computeCellDrawStatus } from "@/lib/lottery-cell-status";
import {
  Table,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { RollingDigits } from "@/components/RollingDigits";
import { useLiveTicker } from "@/hooks/use-live-ticker";
import { LAYOUT_TWO_DIGIT_LENGTHS } from "@/lib/lottery-constants";

interface LotteryTableLayoutTwoProps {
  periodData: any;
  dateParam: string;
  displayConfig?: any;
}

// Prizes with subtle light gray background matching standard reference table (G7, G5, G3, G1)
const LIGHT_BG_PRIZE_KEYS = new Set(["gSeven", "gFive", "gThree", "gOne"]);

// ── Static metadata — built once, not on every render ──────────────
const PRIZES_META: { key: string; label: string }[] = [
  { key: "db", label: "Đ. B" },
  { key: "gOne", label: "Gi 1" },
  { key: "gTwo", label: "Gi 2 (1)" },
  { key: "gTwo", label: "Gi 2 (2)" },
  ...Array.from({ length: 6 }, (_, i) => ({ key: "gThree", label: `Gi 3 (${i + 1})` })),
  ...Array.from({ length: 4 }, (_, i) => ({ key: "gFour", label: `Gi 4 (${i + 1})` })),
  ...Array.from({ length: 6 }, (_, i) => ({ key: "gFive", label: `Gi 5 (${i + 1})` })),
  ...Array.from({ length: 3 }, (_, i) => ({ key: "gSix", label: `Gi 6 (${i + 1})` })),
  ...Array.from({ length: 4 }, (_, i) => ({ key: "gSeven", label: `Gi 7 (${i + 1})` })),
];

const NUMBERED_KEYS = new Set(["gTwo", "gThree", "gFour", "gFive", "gSix", "gSeven"]);

const DEFAULT_ROW_LABELS: { key: string; defaultLabel: string }[] = [
  { key: "db", defaultLabel: "Đ. B" },
  { key: "gOne", defaultLabel: "Gi 1" },
  { key: "gTwo", defaultLabel: "Gi 2" },
  { key: "gThree", defaultLabel: "Gi 3" },
  { key: "gFour", defaultLabel: "Gi 4" },
  { key: "gFive", defaultLabel: "Gi 5" },
  { key: "gSix", defaultLabel: "Gi 6" },
  { key: "gSeven", defaultLabel: "Gi 7" },
];

// Draw / load order: Start from Gi 1 (gOne) down to bottom (Gi 7), then Đ. B (db) at top is last
const DRAW_ORDER_KEYS = [
  "gOne",
  "gTwo",
  "gThree",
  "gFour",
  "gFive",
  "gSix",
  "gSeven",
  "db",
];

function getRowLabel(
  key: string,
  defaultLabel: string,
  prizeLabels: string[] | undefined
) {
  if (!Array.isArray(prizeLabels)) return defaultLabel;
  const idx = PRIZES_META.findIndex((item) => item.key === key);
  if (idx !== -1 && prizeLabels[idx]) {
    let label = prizeLabels[idx];
    if (NUMBERED_KEYS.has(key)) label = label.replace(/\s*\(\d+\)$/, "");
    return label;
  }
  return defaultLabel;
}

// ── Pure render function — no component state needed, so it lives ──
// outside the component and isn't recreated every render.
function renderNorthernPrizeCell(
  key: string,
  prizes: Prize[] | undefined,
  dateParam: string,
  drawTime: string | undefined,
  config: any,
  getSlotIndex: (key: string, idx: number) => number,
  allColumnPrizes: { pz: Prize; expectedLength: number }[],
  currentMoment?: dayjs.Dayjs,
  showTableTime?: string | null,
  splashDelaySeconds?: number | null,
  locationUpdatedAt?: string | null,
) {
  if (!prizes || prizes.length === 0)
    return <div className="hover:bg-[#fbebd7] text-zinc-300 font-normal leading-none py-0.5 h-[1.3em] flex items-center justify-center w-full cursor-pointer">--</div>;

  const expectedLength = LAYOUT_TWO_DIGIT_LENGTHS[key] ?? 5;
  const cellItem =
    "hover:bg-[#fbebd7] w-full  cursor-pointer leading-none flex items-center justify-center text-center";

  const val = (pz: Prize, idx: number) => {
    const slotIdx = getSlotIndex(key, idx);
    const cellStatus = computeCellDrawStatus(
      dateParam,
      drawTime,
      0,
      slotIdx,
      config,
      currentMoment,
      showTableTime,
      splashDelaySeconds,
      locationUpdatedAt,
    );
    const len = pz.value ? pz.value.length : expectedLength;


    // Stage 3 — Reveal the real number (timing cleared AND value ready)
    if (cellStatus === "done" && pz.value) {
      return <span className="w-full h-[1.3em] flex items-center justify-center leading-none">{pz.value}</span>;
    }

    // Check if any previous prize in this column is still waiting for its value
    const anyPreviousMissingValue = allColumnPrizes
      .slice(0, slotIdx)
      .some((entry) => !entry.pz.value);

    // Stage 1 — Not yet time for this slot's splash OR previous slot has no number yet (keep spinning)
    if (cellStatus === "pending" || anyPreviousMissingValue) {
      return (
        <span className="w-full h-[1.3em] flex items-center justify-center overflow-hidden leading-none">
          {Array.from({ length: expectedLength }).map((_, d) => (
            <DigitSpinner key={d} className="my-0.5 h-2.5 w-2.5 sm:h-3 sm:w-3" />
          ))}
        </span>
      );
    }

    // Stage 2 — All previous slots have numbers; this slot actively splashes
    return (
      <span className="w-full h-[1.3em] flex items-center justify-center leading-none">
        <RollingDigits length={len} />
      </span>
    );
  };


  switch (key) {
    case "db":
      return (
        <div className={`${cellItem} text-primary text-[46px] md:text-[40px] font-semibold py-0.5 sm:py-1`}>
          {val(prizes[0], 0)}
        </div>
      );
    case "gOne":
      return (
        <div className={`${cellItem} text-zinc-800 font-semibold text-[35px] md:text-[30px] py-0.5`}>
          {val(prizes[0], 0)}
        </div>
      );
    case "gTwo":
      return (
        <div className="flex justify-around items-stretch w-full h-full text-zinc-800 font-semibold text-[25px] md:text-[20px]">
          {prizes.map((pz, idx) => (
            <div key={idx} className={`${cellItem} flex-1 py-0.5`}>{val(pz, idx)}</div>
          ))}
        </div>
      );
    case "gThree":
    case "gFive":
      return (
        <div className="grid grid-cols-3 w-full h-full text-center text-zinc-800 font-semibold text-[25px] md:text-[20px]">
          {prizes.map((pz, idx) => (
            <div key={idx} className={`${cellItem} py-0.5`}>{val(pz, idx)}</div>
          ))}
        </div>
      );
    case "gFour":
      return (
        <div className="grid grid-cols-2 w-full h-full text-center text-zinc-800 font-semibold text-[25px] md:text-[20px]">
          {prizes.map((pz, idx) => (
            <div key={idx} className={`${cellItem} py-0.5`}>{val(pz, idx)}</div>
          ))}
        </div>
      );
    case "gSix":
      return (
        <div className="grid grid-cols-3 w-full h-full text-center text-zinc-800 font-semibold text-[25px] md:text-[20px]">
          {prizes.map((pz, idx) => (
            <div key={idx} className={`${cellItem} py-0.5`}>{val(pz, idx)}</div>
          ))}
        </div>
      );
    case "gSeven":
      return (
        <div className="grid grid-cols-4 w-full h-full text-center text-primary font-semibold text-[40px] md:text-[35px]">
          {prizes.map((pz, idx) => (
            <div key={idx} className={`${cellItem} py-0.5`}>{val(pz, idx)}</div>
          ))}
        </div>
      );
    default:
      return null;
  }
}

export function LotteryTableLayoutTwo({
  periodData,
  dateParam,
  displayConfig: propDisplayConfig,
}: LotteryTableLayoutTwoProps) {
  const currentMoment = useLiveTicker(1000);
  const { data: displaySettings } = trpc.getLotteryDisplaySettings.useQuery(undefined, {
    enabled: !propDisplayConfig,
  });
  const displayConfig = propDisplayConfig ?? displaySettings ?? DEFAULT_LOTTERY_DISPLAY_SETTINGS;
  const rows = useMemo(() => {
    if (!periodData?.data?.length) return [];
    return DEFAULT_ROW_LABELS.map(({ key, defaultLabel }) => ({
      key,
      label: getRowLabel(key, defaultLabel, periodData.prizeLabels),
    }));
  }, [periodData?.prizeLabels]);

  if (!periodData || !periodData.data || periodData.data.length === 0) return null;
  const mainData = periodData.data[0] as LocationData;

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
      {/* Table header */}
      <div className="bg-primary text-primary-foreground font-bold text-center flex flex-row justify-center items-center gap-1.5 uppercase py-1.5 px-2 text-[17px] md:text-base whitespace-nowrap">
        <span className="font-kantum text-[19px] md:text-lg">{drawDateTimeLabel}</span>
        <span>{formattedName}</span>
      </div>

      <div className="w-full overflow-hidden">
        <div className="w-full">
          <Table className="w-full border-collapse table-fixed">
            <TableBody>
              {/* Location row */}
              <TableRow className="border-b border-zinc-200 font-bold hover:bg-transparent">
                <TableCell className="font-semibold capitalize text-[21px] md:text-lg border-r border-zinc-200 w-1/5 text-center py-1">
                  {dayjs(dateParam).format("dddd")}
                </TableCell>
                <TableCell className="text-[21px] md:text-lg text-center font-semibold py-1 w-4/5">
                  Ngày: {formatDisplayDateTime(dateParam, undefined, "DD/MM/YYYY")}
                </TableCell>
              </TableRow>

              {/* Prize rows */}
              {(() => {
                // Collect all prizes in draw sequence order (Gi 1 down to Gi 7, then Đ. B last)
                const allColumnPrizes: { pz: Prize; expectedLength: number }[] = [];
                const slotIndexMap: Record<string, number> = {};

                DRAW_ORDER_KEYS.forEach((key) => {
                  const prizes = (mainData[key] as Prize[]) || [];
                  const expectedLength = LAYOUT_TWO_DIGIT_LENGTHS[key] ?? 5;
                  prizes.forEach((pz, idx) => {
                    slotIndexMap[`${key}_${idx}`] = allColumnPrizes.length;
                    allColumnPrizes.push({ pz, expectedLength });
                  });
                });

                return rows.map((row) => {
                  const prizes = mainData[row.key] as Prize[];
                  const isLightBg = LIGHT_BG_PRIZE_KEYS.has(row.key);
                  return (
                    <TableRow
                      key={row.key}
                      className={`border-b border-zinc-200 last:border-b-0 transition-colors ${isLightBg ? "bg-muted/50" : ""
                        }`}
                    >
                      <TableCell className="p-0 font-medium text-xl md:text-base text-muted-foreground border-r border-zinc-200 text-center w-1/5">
                        {row.label}
                      </TableCell>
                      <TableCell className="p-0 text-center text-primary w-4/5">
                        {renderNorthernPrizeCell(
                          row.key,
                          prizes,
                          dateParam,
                          periodData?.displayNumber,
                          displayConfig,
                          (key, idx) => slotIndexMap[`${key}_${idx}`] ?? 0,
                          allColumnPrizes,
                          currentMoment,
                          periodData?.showTableTime,
                          periodData?.splashDelaySeconds,
                          mainData?.updatedAt,
                        )}
                      </TableCell>
                    </TableRow>
                  );
                });
              })()}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}