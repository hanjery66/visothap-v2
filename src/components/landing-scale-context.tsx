"use client";

import React, { createContext, useContext } from "react";

interface LandingScaleContextValue {
  scale: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  overlayEl: HTMLDivElement | null;
}

const LandingScaleContext = createContext<LandingScaleContextValue>({
  scale: 1,
  containerRef: { current: null },
  overlayEl: null,
});

export function LandingScaleProvider({
  scale,
  containerRef,
  overlayEl,
  children,
}: {
  scale: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  overlayEl: HTMLDivElement | null;
  children: React.ReactNode;
}) {
  return (
    <LandingScaleContext.Provider value={{ scale, containerRef, overlayEl }}>
      {children}
    </LandingScaleContext.Provider>
  );
}

export function useLandingScale() {
  return useContext(LandingScaleContext);
}
