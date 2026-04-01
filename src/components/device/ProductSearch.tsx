import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useDebouncedSearch, highlightParts } from "../../hooks/useSearch";
import type { ProductRow } from "../../types";

interface ProductSearchProps {
  products: ProductRow[];
  onSelectProduct: (product: ProductRow) => void;
  placeholder?: string;
}

const ProductSearch: React.FC<ProductSearchProps> = ({
  products,
  onSelectProduct,
  placeholder = "ابحث في منتجات المخزن...",
}) => {
  const [value, setValue] = useState("");
  const debounced = useDebouncedSearch(value, 220);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const results = useMemo(() => {
    const query = debounced.trim().toLowerCase();
    const inStock = products.filter((p) => p.quantity > 0);
    if (!query) {
      return inStock.slice(0, 12);
    }
    return inStock
      .filter((product) => product.name.toLowerCase().includes(query))
      .slice(0, 12);
  }, [products, debounced]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, results.length]);

  const pick = useCallback(
    (product: ProductRow) => {
      onSelectProduct(product);
      setValue("");
      setActiveIndex(0);
      setMenuOpen(false);
    },
    [onSelectProduct]
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!menuOpen || results.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const p = results[activeIndex];
        if (p) pick(p);
      } else if (e.key === "Escape") {
        setMenuOpen(false);
        setValue("");
      }
    },
    [activeIndex, menuOpen, pick, results]
  );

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
    setMenuOpen(true);
  };

  const scheduleClose = () => {
    blurTimer.current = setTimeout(() => setMenuOpen(false), 150);
  };

  return (
    <div className="relative">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={openMenu}
        onBlur={scheduleClose}
        placeholder={placeholder}
        className="w-full rounded-lg border border-neutral-700/80 bg-neutral-800/90 px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-blue-500/60 focus:outline-none focus:ring-1 focus:ring-blue-500/40"
        autoComplete="off"
      />

      {menuOpen && (
        <div
          ref={listRef}
          className="absolute inset-x-0 top-[calc(100%+8px)] z-20 max-h-72 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 shadow-lg"
          onMouseDown={(e) => e.preventDefault()}
        >
          {results.length > 0 ? (
            results.map((product, idx) => {
              const parts = highlightParts(product.name, q);
              const active = idx === activeIndex;
              return (
                <button
                  key={product.ProductID}
                  type="button"
                  data-idx={idx}
                  onClick={() => pick(product)}
                  className={`flex w-full items-center justify-between gap-3 border-b border-white/5 px-3 py-3 text-right transition last:border-b-0 ${
                    active ? "bg-neutral-800" : "hover:bg-neutral-800/80"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {parts.map((p, i) =>
                        p.match ? (
                          <mark
                            key={i}
                            className="bg-amber-500/30 text-amber-100"
                          >
                            {p.text}
                          </mark>
                        ) : (
                          <span key={i}>{p.text}</span>
                        )
                      )}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      المخزون: {product.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-neutral-300">
                    {product.price.toFixed(2)}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="px-3 py-4 text-sm text-neutral-500">
              لا توجد منتجات متاحة
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default memo(ProductSearch);
