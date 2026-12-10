"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import {
  getAllModules,
  getAllPapers,
  getFacets,
  getSyllabuses,
  type Facets,
  type Module,
  type QualificationGroup,
} from "@/lib/api";

/**
 * Everything the landing page shows from the bank, loaded once on mount and
 * shared by every section. Client-side on purpose: the site is a static
 * export, so no page may need a server at request time. Each section draws
 * a quiet placeholder until its data is in, and nothing breaks if the API
 * is down: the links still work.
 */
export type LandingData = {
  groups: QualificationGroup[];
  facets: Facets | null;
  modules: Module[];
  subjectCount: number;
  ready: boolean;
  failed: boolean;
};

const empty: LandingData = { groups: [], facets: null, modules: [], subjectCount: 0, ready: false, failed: false };

const Ctx = createContext<LandingData>(empty);

export function useLandingData() {
  return useContext(Ctx);
}

export function LandingDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LandingData>(empty);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [papers, facets, modules] = await Promise.all([
          getAllPapers(),
          getFacets(),
          getAllModules().catch(() => [] as Module[]),
        ]);
        const { byQualification, withPapers } = await getSyllabuses(papers);
        if (!alive) return;
        setData({
          // A qualification with no papers yet is a dead end.
          groups: byQualification.filter((g) => g.paperCount > 0),
          facets,
          modules,
          subjectCount: withPapers.length,
          ready: true,
          failed: false,
        });
      } catch (err) {
        console.error("Landing: could not load the bank:", err);
        if (alive) setData({ ...empty, failed: true });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}
