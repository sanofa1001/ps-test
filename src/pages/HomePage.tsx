import { useEffect, useMemo, useState } from "react";
import { FiSearch } from "react-icons/fi";

import Header from "../components/Header";
import Card from "../components/Card";
import { PageBody, PageShell } from "../components/layout/PageShell";
import { usePlaystations } from "../hooks/usePlaystations";
import type { Playstation } from "../types";

export default function HomePage() {
  const { playstations, getAllPlaystations } = usePlaystations();
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    void getAllPlaystations();
  }, [getAllPlaystations]);

  const filteredPlaystations = useMemo(() => {
    if (!searchQuery.trim()) return playstations;
    const query = searchQuery.toLowerCase();
    return playstations.filter((ps) =>
      ps.PlayStationName?.toLowerCase().includes(query) ||
      ps.PlayStationType?.toLowerCase().includes(query) ||
      String(ps.PlayStationID).includes(query)
    );
  }, [playstations, searchQuery]);

  return (
    <PageShell>
      <Header />

      <div className="px-5 pb-3 pt-4" dir="ltr">
        <div className="flex items-center justify-between">
          <h1 className="text-left text-2xl font-semibold text-white md:text-3xl">
            Available PlayStations
          </h1>
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="بحث عن جهاز..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-lg border border-neutral-700 bg-neutral-800 pl-10 pr-4 py-2 text-sm text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <PageBody className="flex min-h-0 flex-1 flex-col rounded-t-none bg-black">
        <div
          dir="ltr"
          className="h-full min-h-0 overflow-y-auto overflow-x-hidden px-3 pb-6"
        >
          <div className="mx-auto w-full py-4">
            <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-3 content-start">
              {filteredPlaystations.length === 0 ? (
                <div className="col-span-full rounded-xl border border-white/5 bg-neutral-900 p-8 text-center text-neutral-400 shadow-md">
                  {searchQuery ? "لا توجد نتائج للبحث" : "لا توجد أجهزة حاليًا"}
                </div>
              ) : (
                filteredPlaystations.map((playstation: Playstation) => (
                  <Card
                    key={playstation.PlayStationID}
                    ps={playstation}
                    onDeviceUpdated={getAllPlaystations}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}
