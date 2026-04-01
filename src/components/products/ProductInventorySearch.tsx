import { memo, useEffect, useMemo, useRef, useState } from "react";

import { useDebouncedSearch, highlightParts } from "../../hooks/useSearch";
import type { ProductRow } from "../../types";

type Props = {
  products: ProductRow[];
  search: string;
  onSearchChange: (value: string) => void;
  onPick: (product: ProductRow) => void;
};

function ProductInventorySearch({
  products,
  search,
  onSearchChange,
  onPick,
}: Props) {
  const debounced = useDebouncedSearch(search, 200);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topBestsellers = useMemo(() => {
    return products
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [products]);

  const results = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    if (!q) return topBestsellers;
    return products
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 14);
  }, [products, debounced, topBestsellers]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, results.length]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const q = debounced.trim();

  const openMenu = () => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
    setOpen(true);
  };

  const scheduleClose = () => {
    blurTimer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <div className="relative w-full">
      <input
        type="search"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        onFocus={openMenu}
        onBlur={scheduleClose}
        onKeyDown={(e) => {
          if (!open || results.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const p = results[activeIndex];
            if (p) {
              onPick(p);
              setOpen(false);
            }
          }
        }}
        placeholder="ابحث عن منتج..."
        className="w-full rounded-lg border border-neutral-700/80 bg-neutral-800/90 px-4 py-3 text-base sm:text-lg text-white placeholder:text-neutral-500 focus:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        autoComplete="off"
      />

      {open && (
        <div
          ref={listRef}
          className="absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-96 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 shadow-2xl"
          onMouseDown={(e) => e.preventDefault()}
        >
          {results.length > 0 ? (
            <>
              {search.trim() === "" && (
                <div className="border-b border-white/5 px-3 py-2 text-xs font-semibold text-neutral-400">
                  أكثر المنتجات مبيعاً
                </div>
              )}
              {results.map((product, idx) => {
                const parts = highlightParts(product.name, q);
                const active = idx === activeIndex;
                return (
                  <button
                    key={product.ProductID}
                    type="button"
                    data-idx={idx}
                    className={`flex w-full items-center justify-between gap-2 border-b border-white/5 px-3 py-2.5 text-right text-sm last:border-b-0 ${
                      active ? "bg-neutral-800" : "hover:bg-neutral-800/70"
                    }`}
                    onClick={() => {
                      onPick(product);
                      setOpen(false);
                    }}
                  >
                    <span className="min-w-0 truncate text-white">
                      {parts.map((p, i) =>
                        p.match ? (
                          <mark key={i} className="bg-amber-500/25 text-amber-100">
                            {p.text}
                          </mark>
                        ) : (
                          <span key={i}>{p.text}</span>
                        )
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-neutral-500">
                      {product.quantity} وحدة
                    </span>
                  </button>
                );
              })}
            </>
          ) : (
            <div className="px-3 py-4 text-center text-sm text-neutral-500">
              لا توجد نتائج
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default memo(ProductInventorySearch);
