"use client";

import { useState, useEffect } from "react";
import dayjs from "dayjs";
import { trpc } from "@/app/_trpc/client";
import { formatDisplayDateTime } from "@/lib/utils";
import {
  Prize,
  LocationData,
  LotteryPeriod,
  LotteryState,
} from "@/lib/mockData";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ChevronDownIcon,
  CheckCircle2,
  Loader2,
  DatabaseZap,
  Pencil,
  Check,
  X,
  Settings,
  Trash2,
  Clock,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { getDayKeyFromDate } from "@/lib/lottery-schedule";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import LotterySettingDialog from "./_component/lottery-setting-dialog";
import {
  LAYOUT_ONE_DIGIT_LENGTHS,
  LAYOUT_TWO_DIGIT_LENGTHS,
} from "@/lib/lottery-constants";
import type { LotterySchedule } from "@/db/schema";

// ---------------------------------------------------------------------------
// Period grid editor — renders one table per period with textarea column inputs
// ---------------------------------------------------------------------------
interface PeriodEditorProps {
  periodData: LotteryPeriod;
  sessionId: string;
  onSaved: () => void;
  date?: string;
  shiftId?: string | null;
}

function PeriodEditor({
  periodData,
  sessionId,
  onSaved,
  date,
  shiftId,
}: PeriodEditorProps) {

  if (!periodData?.data?.length) return null;
  const locations: LocationData[] = periodData.data;
  const isNorthern = periodData.displayTable === "fourth"

  // Build the list of expected prize labels matching visual table layout exactly
  const getPrizesMeta = () => {
    const list: { key: string; label: string }[] = [];
    if (isNorthern) {
      list.push({ key: "db", label: "Đ. B" });
      list.push({ key: "gOne", label: "Gi 1" });
      list.push({ key: "gTwo", label: "Gi 2 (1)" });
      list.push({ key: "gTwo", label: "Gi 2 (2)" });
      for (let i = 1; i <= 6; i++)
        list.push({ key: "gThree", label: `Gi 3 (${i})` });
      for (let i = 1; i <= 4; i++)
        list.push({ key: "gFour", label: `Gi 4 (${i})` });
      for (let i = 1; i <= 6; i++)
        list.push({ key: "gFive", label: `Gi 5 (${i})` });
      for (let i = 1; i <= 3; i++)
        list.push({ key: "gSix", label: `Gi 6 (${i})` });
      for (let i = 1; i <= 4; i++)
        list.push({ key: "gSeven", label: `Gi 7 (${i})` });
    } else {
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
    }
    return list;
  };

  const prizeMeta = getPrizesMeta();
  const expectedCount = prizeMeta.length;
  const utils = trpc.useUtils();

  // Helper to extract ordered prizes for a location in correct layout order
  const getOrderedPrizes = (loc: LocationData): Prize[] => {
    const prizes: Prize[] = [];
    const keys: (keyof LocationData)[] = isNorthern
      ? ["db", "gOne", "gTwo", "gThree", "gFour", "gFive", "gSix", "gSeven"]
      : [
        "gEight",
        "gSeven",
        "gSix",
        "gFive",
        "gFour",
        "gThree",
        "gTwo",
        "gOne",
        "db",
      ];

    for (const key of keys) {
      const group = loc[key];
      if (Array.isArray(group)) prizes.push(...group);
    }
    return prizes;
  };

  const getInitialText = (loc: LocationData) => {
    return getOrderedPrizes(loc)
      .map((pz) => pz.value ?? "")
      .join("\n");
  };

  const [columnTexts, setColumnTexts] = useState<Record<string, string>>({});
  const [dirtyColumns, setDirtyColumns] = useState<Set<string | number>>(new Set());
  const dirty = dirtyColumns.size > 0;

  // ── Inline edit state for location headers ──────────────────────────────
  type LocationEdit = { location: string; code: string };
  const [locationEdits, setLocationEdits] = useState<
    Record<string, LocationEdit>
  >({});
  const [editingLocId, setEditingLocId] = useState<string | null>(null);

  // ── Inline edit state for prize labels ─────────────────────────────────
  // Seed from DB prizeLabels (string[] stored per session) or fall back to static defaults
  const getInitialLabels = () =>
    prizeMeta.map(
      (pm, idx) =>
        (periodData.prizeLabels as string[] | null)?.[idx] ?? pm.label,
    );
  const [labelEdits, setLabelEdits] = useState<string[]>(getInitialLabels);
  const [editingLabelIdx, setEditingLabelIdx] = useState<number | null>(null);
  const [labelDraft, setLabelDraft] = useState("");

  // Sync if parent updates (e.g. on invalidation / refetch)
  useEffect(() => {
    const initialTexts: Record<string, string> = {};
    locations.forEach((loc: LocationData, idx: number) => {
      initialTexts[loc.code || idx] = getInitialText(loc);
    });
    setColumnTexts(initialTexts);
    setDirtyColumns(new Set());
    // Reset location edits to reflect new data
    const initLocEdits: Record<string, LocationEdit> = {};
    locations.forEach((loc: LocationData) => {
      if (loc._id)
        initLocEdits[loc._id] = { location: loc.location, code: loc.code };
    });
    setLocationEdits(initLocEdits);
    // Reset label edits — prefer DB values, fall back to static defaults
    setLabelEdits(
      prizeMeta.map(
        (pm, idx) =>
          (periodData.prizeLabels as string[] | null)?.[idx] ?? pm.label,
      ),
    );
  }, [periodData]);

  const { mutate: updateLocation, isPending: isUpdatingLocation } =
    trpc.updateLotteryLocation.useMutation({
      onSuccess: () => {
        utils.getLotteryByDate.invalidate();
        setEditingLocId(null);
      },
    });

  const handleLocationSave = (locId: string) => {
    const edit = locationEdits[locId];
    if (!edit || !edit.location.trim() || !edit.code.trim()) return;
    updateLocation({
      locationId: locId,
      location: edit.location.trim(),
      code: edit.code.trim(),
    });
  };

  const handleLocationCancel = (loc: LocationData) => {
    if (loc._id) {
      setLocationEdits((prev) => ({
        ...prev,
        [loc._id!]: { location: loc.location, code: loc.code },
      }));
    }
    setEditingLocId(null);
  };

  const handleLabelEdit = (idx: number) => {
    setLabelDraft(labelEdits[idx]);
    setEditingLabelIdx(idx);
  };

  const { mutate: persistLabels, isPending: isSavingLabel } =
    trpc.updatePrizeLabels.useMutation({
      onSuccess: () => utils.getLotteryByDate.invalidate(),
    });

  const handleLabelSave = (idx: number) => {
    if (!labelDraft.trim()) return;
    const next = [...labelEdits];
    next[idx] = labelDraft.trim();
    setLabelEdits(next);
    setEditingLabelIdx(null);
    // Persist full updated array to DB
    persistLabels({ sessionId, labels: next });
  };

  const handleLabelCancel = () => setEditingLabelIdx(null);

  const { data: pendingSyncs, refetch: refetchSyncs } =
    trpc.getHanjeryPendingSyncs.useQuery(undefined, {
      refetchInterval: (query) => {
        const list = query.state.data;
        return list && list.length > 0 ? 1000 : 5000;
      },
    });

  const { mutate: sendNow, isPending: isSendingNow } =
    trpc.sendHanjeryNow.useMutation({
      onSuccess: () => {
        toast.success("Sent to Hanjery successfully!");
        refetchSyncs();
      },
      onError: (err) => {
        toast.error(`Failed to send to Hanjery: ${err.message}`);
      },
    });

  const { mutate: cancelSync, isPending: isCancelingSync } =
    trpc.cancelHanjerySync.useMutation({
      onSuccess: () => {
        toast.info("Hanjery sync cancelled");
        refetchSyncs();
      },
      onError: (err) => {
        toast.error(`Failed to cancel sync: ${err.message}`);
      },
    });

  const activeSync = pendingSyncs?.find((s: any) => s.shiftId === shiftId);

  const { mutate: savePrizes, isPending } =
    trpc.upsertLotteryPrizes.useMutation({
      onSuccess: (res: any) => {
        onSaved();
        utils.getLotteryByDate.invalidate();
        refetchSyncs();
        if (res?.hanjerySync?.scheduled) {
          const sec = res.hanjerySync.remainingSeconds ?? 0;
          const mins = Math.floor(sec / 60);
          const secs = sec % 60;
          toast.success(
            `Saved! Hanjery sync scheduled in ${mins}m ${secs}s (waiting for spin animation to finish)`
          );
        } else if (res?.hanjerySync?.sentImmediately) {
          toast.success("Saved and synced to Hanjery!");
        } else {
          toast.success("Saved successfully");
        }
      },
      onError(error) {
        toast.error(error.message);
      },
    });

  const getNormalizedLines = (rawText: string) => {
    let rawLines = (rawText ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    // If last line is empty and we have one extra line, remove it (typical copy-paste artifact)
    if (
      rawLines.length === expectedCount + 1 &&
      rawLines[expectedCount] === ""
    ) {
      rawLines = rawLines.slice(0, expectedCount);
    }
    return rawLines;
  };

  const getExpectedDigitLength = (lineIdx: number): number => {
    const digitLengths = isNorthern
      ? LAYOUT_TWO_DIGIT_LENGTHS
      : LAYOUT_ONE_DIGIT_LENGTHS;
    const meta = prizeMeta[lineIdx];
    return digitLengths[meta?.key] ?? 5;
  };

  const handleTextareaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    // Allow keyboard shortcuts (Cmd/Ctrl + C, V, A, Z, etc.)
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const textarea = e.currentTarget;
    const val = textarea.value;
    const selStart = textarea.selectionStart;
    const selEnd = textarea.selectionEnd;

    // Disallow Enter if we already reached expectedCount lines (when not replacing text)
    if (e.key === "Enter") {
      const lines = val.split("\n");
      if (lines.length >= expectedCount && selStart === selEnd) {
        e.preventDefault();
      }
      return;
    }

    // Handle single character inputs
    if (e.key.length === 1) {
      // Disallow non-digit characters
      if (!/^\d$/.test(e.key)) {
        e.preventDefault();
        return;
      }

      // If user selected text to replace, allow replacement
      if (selStart !== selEnd) return;

      const textBeforeCursor = val.slice(0, selStart);
      const currentLineIdx = textBeforeCursor.split("\n").length - 1;

      if (currentLineIdx >= expectedCount) {
        e.preventDefault();
        return;
      }

      const lines = val.split("\n");
      const currentLineText = lines[currentLineIdx] ?? "";
      const maxLen = getExpectedDigitLength(currentLineIdx);

      // Block typing if current line already has enough digits
      if (currentLineText.length >= maxLen) {
        e.preventDefault();
      }
    }
  };

  const validateLines = (currentLines: string[]) => {
    if (currentLines.length === 0) {
      return { isValid: false, count: 0, error: undefined };
    }
    if (currentLines.length < expectedCount) {
      return {
        isValid: false,
        count: currentLines.length,
        error: `Not enough values (${currentLines.length}/${expectedCount})`,
      };
    }
    if (currentLines.length > expectedCount) {
      return {
        isValid: false,
        count: currentLines.length,
        error: `Too many values (${currentLines.length}/${expectedCount})`,
      };
    }

    for (let i = 0; i < currentLines.length; i++) {
      const val = currentLines[i];
      const meta = prizeMeta[i];
      const expectedLen = getExpectedDigitLength(i);
      const label = labelEdits[i] ?? meta?.label ?? `Row ${i + 1}`;

      if (!/^\d+$/.test(val)) {
        return {
          isValid: false,
          count: currentLines.length,
          error: `Line ${i + 1} (${label}): numbers only`,
        };
      }

      if (val.length !== expectedLen) {
        return {
          isValid: false,
          count: currentLines.length,
          error: `Line ${i + 1} (${label}): need ${expectedLen} digits (got ${val.length})`,
        };
      }
    }

    return { isValid: true, count: currentLines.length, error: undefined };
  };

  const handleCancel = () => {
    const initialTexts: Record<string, string> = {};
    locations.forEach((loc: LocationData, idx: number) => {
      initialTexts[loc.code || idx] = getInitialText(loc);
    });
    setColumnTexts(initialTexts);
    setDirtyColumns(new Set());
  };

  const handleSave = () => {
    const allUpdates: { prizeId: string; value: string }[] = [];
    const savedLocKeys: (string | number)[] = [];

    locations.forEach((loc: LocationData, idx: number) => {
      const locKey = loc.code || idx;
      const text = columnTexts[locKey] ?? "";
      const currentLines = getNormalizedLines(text);
      const validation = validateLines(currentLines);

      // Only save valid dirty columns
      if (!dirtyColumns.has(locKey) || !validation.isValid) return;

      const orderedPrizes = getOrderedPrizes(loc);
      orderedPrizes.forEach((pz: Prize, pzIdx: number) => {
        if (!pz.id) return;
        allUpdates.push({
          prizeId: pz.id,
          value: currentLines[pzIdx] ?? "",
        });
      });
      savedLocKeys.push(locKey);
    });

    if (allUpdates.length === 0) return;

    const validHanjeryItems = locations
      .map((loc, idx) => {
        const locKey = loc.code || idx;
        const text = columnTexts[locKey] ?? "";
        const currentLines = getNormalizedLines(text);
        const validation = validateLines(currentLines);
        // Only include columns that have valid, complete numbers
        if (!validation.isValid || currentLines.length === 0) {
          return null;
        }
        return {
          date: date || dayjs().format("YYYY-MM-DD"),
          shift_id: shiftId!,
          column: `V${idx + 1}`,
          raw: currentLines.join("\n"),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const hanjeryPayload =
      shiftId && validHanjeryItems.length > 0 ? validHanjeryItems : undefined;

    savePrizes(
      {
        updates: allUpdates,
        hanjeryPayload,
      },
      {
        onSuccess: (res: any) => {
          setDirtyColumns((prev) => {
            const next = new Set(prev);
            savedLocKeys.forEach((key) => next.delete(key));
            return next;
          });
          refetchSyncs();
          if (res?.hanjerySync?.scheduled) {
            const sec = res.hanjerySync.remainingSeconds ?? 0;
            const mins = Math.floor(sec / 60);
            const secs = sec % 60;
            toast.success(
              `Saved! Hanjery sync scheduled in ${mins}m ${secs}s (waiting for spin animation to finish)`
            );
          } else if (res?.hanjerySync?.sentImmediately) {
            toast.success("Saved and synced to Hanjery!");
          } else {
            toast.success("Saved successfully");
          }
        },
      }
    );
  };


  const columnStatus = locations.map((loc: LocationData, idx: number) => {
    const locKey = loc.code || idx;
    const text = columnTexts[locKey] ?? "";
    const currentLines = getNormalizedLines(text);
    return { locKey, ...validateLines(currentLines) };
  });

  // Check if any dirty column is valid (for enabling the Save button)
  const hasValidDirtyColumn = columnStatus.some(
    (status) => dirtyColumns.has(status.locKey) && status.isValid
  );

  return (
    <div className="flex gap-4">
      <div className="overflow-x-auto rounded  flex-col  w-full flex justify-center items-center ">
        {activeSync && (
          <div className="w-full max-w-4xl mb-3 flex items-center justify-between bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 px-3.5 py-2.5 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 animate-pulse text-amber-600 dark:text-amber-400" />
              <span>
                <strong>Hanjery sync waiting for spin animation:</strong>{" "}
                {Math.floor(activeSync.remainingSeconds / 60)}m{" "}
                {String(activeSync.remainingSeconds % 60).padStart(2, "0")}s remaining
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs border-amber-500/30 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200"
                onClick={() => sendNow({ shiftId: activeSync.shiftId })}
                disabled={isSendingNow || isCancelingSync}
              >
                {isSendingNow ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Send className="w-3 h-3" />
                )}
                Send to Hanjery Now
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs text-zinc-500 hover:text-destructive"
                onClick={() => cancelSync({ shiftId: activeSync.shiftId })}
                disabled={isSendingNow || isCancelingSync}
              >
                {isCancelingSync && <Loader2 className="w-3 h-3 animate-spin" />}
                Cancel
              </Button>
            </div>
          </div>
        )}
        <table className="w-full max-w-4xl border border-zinc-200  min-w-150 border-collapse text-sm">
          <thead>
            <tr className="bg-primary/5 border-b border-zinc-200">
              <th className="px-3 py-2.5 text-left font-semibold text-zinc-500 w-35">
                Giải
              </th>
              {locations.map((loc: LocationData, i: number) => {
                const locId = loc._id ?? String(i);
                const isEditingThis = editingLocId === locId;
                const draft = locationEdits[locId] ?? {
                  location: loc.location,
                  code: loc.code,
                };
                return (
                  <th
                    key={i}
                    className="px-3 py-2.5 text-center font-bold text-zinc-800 border-l border-zinc-100"
                  >
                    {isEditingThis ? (
                      <div className="flex flex-col gap-1 min-w-30">
                        <input
                          className="w-full text-center text-sm font-bold border border-primary/50 rounded-md px-1 py-0.5 outline-none focus:ring-2 focus:ring-primary/20 bg-white disabled:opacity-50"
                          value={draft.location}
                          disabled={isUpdatingLocation}
                          onChange={(e) =>
                            setLocationEdits((prev) => ({
                              ...prev,
                              [locId]: { ...draft, location: e.target.value },
                            }))
                          }
                          placeholder="Location name"
                          autoFocus
                        />
                        <input
                          className="w-full text-center text-xs font-semibold border border-primary/30 rounded-md px-1 py-0.5 outline-none focus:ring-2 focus:ring-primary/20 bg-white uppercase text-primary disabled:opacity-50"
                          value={draft.code}
                          disabled={isUpdatingLocation}
                          onChange={(e) =>
                            setLocationEdits((prev) => ({
                              ...prev,
                              [locId]: { ...draft, code: e.target.value },
                            }))
                          }
                          placeholder="CODE"
                        />
                        <div className="flex items-center justify-center gap-1 mt-0.5">
                          <button
                            onClick={() => handleLocationSave(locId)}
                            disabled={isUpdatingLocation}
                            className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-md bg-primary text-white hover:bg-primary/90 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition-colors"
                          >
                            {isUpdatingLocation ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            Save
                          </button>
                          <button
                            onClick={() => handleLocationCancel(loc)}
                            disabled={isUpdatingLocation}
                            className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-md border border-zinc-300 text-zinc-600 hover:bg-zinc-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition-colors"
                          >
                            <X className="w-3 h-3" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="group relative flex flex-col items-center gap-0.5">
                        <div className="flex items-center gap-1">
                          <span>{draft.location}</span>
                          <button
                            onClick={() => setEditingLocId(locId)}
                            disabled={isUpdatingLocation || isSavingLabel || isPending}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-400 hover:text-primary disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title="Edit location"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-xs font-semibold text-primary uppercase">
                          {draft.code}
                        </div>
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              {/* Left labels column */}
              <td className="px-3 py-2 border-r border-zinc-200 align-top bg-zinc-50/50">
                <div className="flex flex-col font-mono text-base select-none py-2 gap-0">
                  {prizeMeta.map((pm, idx) => (
                    <div
                      key={idx}
                      className="h-8 flex items-center justify-between text-zinc-500 pr-2 border-b border-zinc-100 last:border-b-0"
                    >
                      {editingLabelIdx === idx ? (
                        <div className="flex items-center gap-1 w-full">
                          <input
                            className="flex-1 min-w-0 text-sm font-semibold border border-primary/50 rounded-md px-1.5 py-0 outline-none focus:ring-1 focus:ring-primary/20 bg-white text-zinc-700 h-6 disabled:opacity-50"
                            value={labelDraft}
                            disabled={isSavingLabel}
                            onChange={(e) => setLabelDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleLabelSave(idx);
                              if (e.key === "Escape") handleLabelCancel();
                            }}
                            autoFocus
                          />
                          <button
                            onClick={() => handleLabelSave(idx)}
                            disabled={isSavingLabel}
                            className="text-primary hover:text-primary/80 transition-colors shrink-0 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                          >
                            {isSavingLabel ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            onClick={handleLabelCancel}
                            disabled={isSavingLabel}
                            className="text-zinc-400 hover:text-zinc-600 transition-colors shrink-0 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="group flex items-center gap-1 w-full">
                          <span className="font-semibold text-zinc-700 flex-1 text-sm md:text-base">
                            {labelEdits[idx] ?? pm.label}
                          </span>
                          <button
                            onClick={() => handleLabelEdit(idx)}
                            disabled={isSavingLabel || isUpdatingLocation || isPending}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-400 hover:text-primary shrink-0 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title="Edit label"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </td>

              {/* Location textarea columns */}
              {locations.map((loc: LocationData, li: number) => {

                const locKey = loc.code || li;
                let text = columnTexts[locKey];
                const hasNumber = /\d/.test(text);
                if (!hasNumber) text = "";
                const status = columnStatus.find((s) => s.locKey === locKey);
                const isValid = status?.isValid ?? false;
                const lineCount = status?.count ?? 0;
                const errorMsg = status?.error;

                return (
                  <td
                    key={li}
                    className="p-2 border-r border-border last:border-r-0 align-top"
                  >
                    <div className="flex flex-col gap-2">

                      <textarea
                        value={text}
                        disabled={isPending}
                        onKeyDown={handleTextareaKeyDown}
                        onChange={(e) => {
                          const rawVal = e.target.value;
                          const rawLines = rawVal.split("\n");
                          const sanitizedLines: string[] = [];
                          const limit = Math.min(rawLines.length, expectedCount);
                          for (let i = 0; i < limit; i++) {
                            const maxLen = getExpectedDigitLength(i);
                            sanitizedLines.push(
                              rawLines[i].replace(/\D/g, "").slice(0, maxLen)
                            );
                          }
                          const nextVal = sanitizedLines.join("\n");
                          setColumnTexts((prev) => ({
                            ...prev,
                            [locKey]: nextVal,
                          }));
                          setDirtyColumns((prev) => new Set(prev).add(locKey));
                        }}
                        onPaste={(e) => {
                          e.preventDefault();

                          const pasted = e.clipboardData.getData("text");

                          const clean = pasted
                            .split(/[\r\n\s\t]+/)
                            .map((v) => v.trim().replace(/\D/g, ""))
                            .filter(Boolean);

                          const groups: string[] = [];

                          for (let i = 0; i < clean.length; i += expectedCount) {
                            const chunk = clean.slice(i, i + expectedCount);
                            const clampedChunk = chunk.map((val, idx) => {
                              const maxLen = getExpectedDigitLength(idx);
                              return val.slice(0, maxLen);
                            });
                            groups.push(clampedChunk.join("\n"));
                          }

                          if (groups.length > 1) {
                            setColumnTexts((prev) => {
                              const next = { ...prev };

                              groups.forEach((group, index) => {
                                if (locations[index]) {
                                  const key = locations[index].code || index;
                                  next[key] = group;
                                }
                              });

                              return next;
                            });

                            setDirtyColumns((prev) => {
                              const next = new Set(prev);
                              groups.forEach((_, index) => {
                                if (locations[index]) {
                                  next.add(locations[index].code || index);
                                }
                              });
                              return next;
                            });
                          } else {
                            setColumnTexts((prev) => ({
                              ...prev,
                              [locKey]: groups[0] ?? "",
                            }));
                            setDirtyColumns((prev) => new Set(prev).add(locKey));
                          }
                        }}
                        className="w-full text-base leading-8 py-2 px-3 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none overflow-hidden tracking-wider transition-all"
                        style={{
                          height: `${expectedCount * 32 + 18}px`, // 32px per line + 16px padding + 2px borders
                        }}
                        placeholder={`V${li + 1} - ${expectedCount} values`}
                      />

                      <div className="text-sm mt-1">
                        {isValid ? (
                          <span className="text-emerald-600 font-medium">
                            ✓ Ready ({lineCount}/{expectedCount} values)
                          </span>
                        ) : lineCount === 0 ? (
                          <span className="text-zinc-400">
                            0/{expectedCount} values
                          </span>
                        ) : errorMsg ? (
                          <span className="text-red-500 font-medium text-xs">
                            ✗ {errorMsg}
                          </span>
                        ) : lineCount < expectedCount ? (
                          <span className="text-amber-600 font-medium">
                            ✗ Not enough ({lineCount}/{expectedCount} values)
                          </span>
                        ) : (
                          <span className="text-red-500 font-semibold">
                            ✗ Too many ({lineCount}/{expectedCount} values)
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>

        {dirty && (
          <div className="flex justify-end gap-2 self-end mt-2">
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold"
              onClick={handleSave}
              disabled={!hasValidDirtyColumn || isPending}
            >
              {isPending && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              {isPending ? "Saving..." : "Save"}
            </Button>
            <Button
              variant="outline"
              className="text-xs font-semibold"
              onClick={handleCancel}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main admin page
// ---------------------------------------------------------------------------
export default function AdminPage() {
  const [selectedDate, setSelectedDate] = useState(
    dayjs().format("YYYY-MM-DD"),
  );
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [activePeriod, setActivePeriod] = useState<
    "first" | "second" | "third" | "fourth"
  >("first");

  const utils = trpc.useUtils();

  // ── Fetch lottery schedule to ensure tabs always have proper titles ───────
  const { data: schedule } = trpc.getLotterySchedule.useQuery();

  // ── Fetch lottery data for selected date (no auto-seed or fallback on admin) ─
  const {
    data: lotteryState,
    isLoading,
    isFetching,
  } = trpc.getLotteryByDate.useQuery(
    { date: selectedDate, autoSeed: false, fallbackToPreviousDate: false },
    { refetchOnWindowFocus: false },
  );

  // ── Mutations ─────────────────────────────────────────────────────────────
  const { mutate: seedDate, isPending: isSeeding } =
    trpc.seedLotteryDate.useMutation({
      onSuccess: () => {
        utils.getLotteryByDate.invalidate({ date: selectedDate });
        toast.success("Date seeded !");
      },
      onError: (e) => toast.error(e.message),
    });

  const { mutate: deleteDate, isPending: isDeleting } =
    trpc.deleteLotteryDate.useMutation({
      onSuccess: () => {
        setShowDeleteDialog(false);
        utils.getLotteryByDate.invalidate({ date: selectedDate });
        toast.success("Date deleted successfully !");
      },
      onError: (e) => toast.error(e.message),
    });

  const hasData = !!lotteryState;
  const isWorking = isSeeding || isDeleting || isFetching;

  const PERIOD_KEYS = ["first", "second", "third", "fourth"] as const;
  const dayKey = getDayKeyFromDate(selectedDate);

  return (
    <div className="flex flex-col gap-4">

      {/* ── Toolbar ────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">

        {/* Date picker */}
        <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              disabled={isWorking}
              className="font-normal min-w-34 text-xs"
            >
              {formatDisplayDateTime(selectedDate, undefined, "DD/MM/YYYY")}
              <ChevronDownIcon className="ml-1 w-4 h-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto" align="start">
            <Calendar
              mode="single"
              selected={dayjs(selectedDate).toDate()}
              onSelect={(date) => {
                if (date) {
                  setSelectedDate(dayjs(date).format("YYYY-MM-DD"));
                  setIsDatePickerOpen(false);
                }
              }}
              disabled={{ after: new Date() }}
              defaultMonth={dayjs(selectedDate).toDate()}
              weekStartsOn={1}
            />
          </PopoverContent>
        </Popover>

        {/* Seed / initialize */}
        <Button
          onClick={() => seedDate({ date: selectedDate })}
          disabled={isWorking}
          className="gap-1.5 text-xs font-semibold"
        >
          {isSeeding ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <DatabaseZap className="w-3.5 h-3.5" />
          )}
          {hasData ? "Re-initialize" : "Initialize Date"}
        </Button>

        {/* Delete / clear date */}
        {hasData && (
          <Button
            onClick={() => setShowDeleteDialog(true)}
            disabled={isWorking}
            className="gap-1.5 text-xs font-semibold"
          >
            {isDeleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Delete Date
          </Button>
        )}

        <LotterySettingDialog />

      </div>

      {/* ── Status hint ─────────────────────────────────────────────────────── */}
      {!hasData && !isLoading && (
        <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 p-8 text-center text-zinc-500">
          <DatabaseZap className="mx-auto mb-2 w-8 h-8 text-zinc-300" />
          <p className="font-semibold text-sm">No data for {formatDisplayDateTime(selectedDate)}</p>
          <p className="text-xs mt-1">
            Click <strong>Initialize Date</strong> to create the blank
            structure.
          </p>
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-10 text-foreground text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading ...
        </div>
      )}

      {/* ── Period tabs + editors ────────────────────────────────────────────── */}
      {hasData && !isLoading && (
        <Tabs
          value={activePeriod}
          onValueChange={(val) =>
            setActivePeriod(val as "first" | "second" | "third" | "fourth")
          }
        >
          <TabsList className="flex justify-start w-fit bg-zinc-100 p-1 mb-3 h-auto gap-1 rounded-lg">
            {PERIOD_KEYS.map((key) => {
              const session = (lotteryState as LotteryState)?.[key];
              const matchedSchedule = schedule?.find(
                // @ts-ignore
                (s: LotterySchedule) => s.dayOfWeek === dayKey && s.period === key
              );
              const timeStr = session?.displayNumber || matchedSchedule?.drawTime;
              const displayTime = timeStr
                ? formatDisplayDateTime(selectedDate, timeStr, "hh:mm A")
                : matchedSchedule?.name || key.toUpperCase();

              return (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="text-xs md:text-sm transition-all whitespace-nowrap rounded-md data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary"
                >
                  {displayTime}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {PERIOD_KEYS.map((key) => {
            const matchedSchedule = schedule?.find(
              // @ts-ignore
              (s: LotterySchedule) => s.dayOfWeek === dayKey && s.period === key
            );
            return (
              <TabsContent
                key={key}
                value={key}
                className="focus-visible:ring-0 mt-0"
              >
                {(() => {
                  const session = (lotteryState as LotteryState)?.[key];
                  if (!session) {
                    return (
                      <div className="flex flex-col items-center justify-center gap-3 py-12 border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50">
                        <DatabaseZap className="w-8 h-8 text-zinc-300" />
                        <p className="font-semibold text-sm text-zinc-600">
                          Period &ldquo;{matchedSchedule?.name || key}&rdquo; is not initialized yet.
                        </p>
                        <Button
                          onClick={() => seedDate({ date: selectedDate })}
                          disabled={isWorking}
                          className="gap-1.5 text-xs font-semibold"
                        >
                          <DatabaseZap className="w-3.5 h-3.5" />
                          Initialize All Periods
                        </Button>
                      </div>
                    );
                  }
                  return (
                    <>
                      {/* Section header */}
                      <div className="mb-3 flex items-center justify-center gap-2 h-9">
                        <span className="font-semibold text-sm border px-4 py-1.5 border-primary/30 bg-primary/5 rounded-lg text-foreground uppercase tracking-wide">
                          {session.name}
                        </span>
                      </div>
                      <PeriodEditor
                        periodData={session}
                        sessionId={session.sessionId ?? ""}
                        date={selectedDate}
                        shiftId={matchedSchedule?.hanjeryShiftId ?? null}
                        onSaved={() => { }}
                      />
                    </>
                  );
                })()}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Lottery Date"
        description={`Are you sure you want to delete all lottery data for ${formatDisplayDateTime(selectedDate, undefined, "DD/MM/YYYY")}? This action cannot be undone.`}
        confirmText="Delete Date"
        loadingText="Deleting..."
        loading={isDeleting}
        onConfirm={() => deleteDate({ date: selectedDate })}
      />
    </div>
  );
}
