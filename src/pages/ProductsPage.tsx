import { useCallback, useEffect, useMemo, useState } from "react";

import { LOW_STOCK_THRESHOLD } from "../../common/constants";
import Button from "../components/Button";
import Header from "../components/Header";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import ProductInventorySearch from "../components/products/ProductInventorySearch";
import HighlightText from "../components/ui/HighlightText";
import { useNotificationsCenter } from "../context/NotificationsContext";
import { useAuth } from "../context/AuthContext";
import { notify } from "../lib/notify";
import { productsApi } from "../services/api";
import type { ProductRow } from "../types";

type StockLevel = "good" | "low" | "out";

function getStockLevel(quantity: number): StockLevel {
  if (quantity === 0) return "out";
  if (quantity <= LOW_STOCK_THRESHOLD) return "low";
  return "good";
}

function StockBadge({ quantity }: { quantity: number }) {
  const level = getStockLevel(quantity);
  const styles = {
    good: {
      label: "جيد",
      className: "border border-green-800/80 bg-green-900/40 text-green-400",
    },
    low: {
      label: "قليل",
      className: "border border-amber-800/80 bg-amber-900/40 text-amber-400",
    },
    out: {
      label: "نفد",
      className: "border border-red-800/80 bg-red-900/40 text-red-400",
    },
  } as const;
  const { label, className } = styles[level];

  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium ${className}`}
    >
      {label}
    </span>
  );
}

function ProductsPage() {
  const { refreshLowStock } = useNotificationsCenter();
  const { isAppLocked } = useAuth();
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [quantity, setQuantity] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await productsApi.list();
      setRows(result);
    } catch {
      notify.error("تعذر تحميل المنتجات");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;

    return rows.filter((product) => {
      const categoryValue = product.category?.toLowerCase() ?? "";
      return (
        product.name.toLowerCase().includes(query) ||
        categoryValue.includes(query)
      );
    });
  }, [rows, search]);

  const totalInventoryValue = useMemo(() => {
    return rows.reduce((sum, p) => {
      const cost = Number(p.purchase_price) || 0;
      return sum + cost * p.quantity;
    }, 0);
  }, [rows]);

  const resetForm = useCallback(() => {
    setEditing(null);
    setSelectedId(null);
    setName("");
    setPrice("");
    setPurchasePrice("");
    setQuantity("");
  }, []);

  const startEdit = useCallback((product: ProductRow) => {
    setEditing(product);
    setSelectedId(product.ProductID);
    setName(product.name);
    setPrice(String(product.price));
    setPurchasePrice(String(product.purchase_price ?? 0));
    setQuantity(String(product.quantity));
  }, []);

  const validateAndParse = (): {
    name: string;
    price: number;
    purchase_price: number;
    quantity: number;
    category: string | null;
  } | null => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      notify.error("أدخل اسم المنتج");
      return null;
    }

    const parsedPrice = parseFloat(price);
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      notify.error("سعر البيع يجب أن يكون أكبر من صفر");
      return null;
    }

    const pp = purchasePrice.trim();
    const parsedPurchase = pp === "" ? 0 : parseFloat(pp);
    if (Number.isNaN(parsedPurchase) || parsedPurchase < 0) {
      notify.error("سعر الشراء يجب أن يكون رقماً ≥ 0");
      return null;
    }

    const quantityInput = quantity.trim();
    if (quantityInput === "") {
      notify.error("أدخل الكمية");
      return null;
    }

    const parsedQuantity = parseInt(quantityInput, 10);
    if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
      notify.error("الكمية يجب أن تكون رقمًا صحيحًا ≥ 0");
      return null;
    }

    return {
      name: trimmedName,
      price: parsedPrice,
      purchase_price: parsedPurchase,
      quantity: parsedQuantity,
      category: null,
    };
  };

  const save = async () => {
    const parsed = validateAndParse();
    if (!parsed) return;

    try {
      await productsApi.upsert({
        ProductID: editing?.ProductID,
        name: parsed.name,
        price: parsed.price,
        quantity: parsed.quantity,
        category: parsed.category,
        purchase_price: parsed.purchase_price,
      });
      notify.success(editing ? "تم التعديل" : "تمت الإضافة");
      resetForm();
      void load();
      void refreshLowStock();
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "خطأ");
    }
  };

  const remove = async (id: number, productName: string) => {
    if (!window.confirm(`هل تريد حذف «${productName}»؟`)) return;
    try {
      await productsApi.remove(id);
      notify.success("تم الحذف");
      if (editing?.ProductID === id) resetForm();
      if (selectedId === id) setSelectedId(null);
      void load();
      void refreshLowStock();
    } catch {
      notify.error("خطأ في الحذف");
    }
  };

  const inputClass =
    "w-full rounded-lg border border-neutral-700/80 bg-neutral-800 p-2.5 text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none text-sm";

  if (isAppLocked) {
    return (
      <PageShell dir="rtl">
        <div className="flex h-full w-full items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="mb-4 text-2xl text-white">🔒</div>
            <p className="text-neutral-400">انقر على أيقونة القفل في الأعلى لإلغاء القفل</p>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell dir="rtl">
      <Header className="shrink-0 rounded-lg">
        <PageTitle title="المنتجات" subtitle="إدارة المخزون" />
      </Header>

      <PageBody className="flex flex-col overflow-hidden">
        {/* Main Content Area - Split Layout (RTL) */}
        <div className="flex-1 flex min-h-0 gap-4 px-3 sm:px-4 py-2 overflow-hidden" dir="rtl">
          {/* Left Section: Search & Product Table (Flex: 1) */}
          <section className="flex-1 flex flex-col min-h-0 rounded-lg border border-neutral-800 bg-neutral-900/50 overflow-hidden">
            {/* Header with Title and Result Count */}
            <div className="shrink-0 border-b border-neutral-800 px-4 py-4">
              <div className="text-right">
                <h2 className="text-lg font-bold text-white">قائمة المنتجات</h2>
                <p className="text-xs text-neutral-400 mt-1">
                  {filteredRows.length} نتيجة من أصل {rows.length}
                </p>
              </div>
            </div>

            {/* Search Bar */}
            <div className="shrink-0 px-4 py-3 border-b border-neutral-800">
              <ProductInventorySearch
                products={rows}
                search={search}
                onSearchChange={setSearch}
                onPick={(p) => startEdit(p)}
              />
            </div>

            {/* Table Section */}
            {filteredRows.length === 0 ? (
              <div className="flex h-full items-center justify-center px-4 text-neutral-500">
                {rows.length === 0 ? "لا توجد منتجات" : "لا توجد نتائج للبحث"}
              </div>
            ) : (
              <div 
                className="min-h-0 flex-1 overflow-y-auto"
                style={{
                  scrollbarWidth: 'thin',
                  scrollbarColor: '#404040 #171717'
                }}
              >
                {/* FIX: Single table with sticky header - columns stay aligned */}
                <table className="w-full border-collapse text-right text-white text-sm">
                  <thead className="sticky top-0 z-10 bg-neutral-800/90 backdrop-blur-sm">
                    <tr className="text-xs font-semibold text-neutral-300 border-b border-neutral-700">
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">الاسم</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">سعر البيع</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">سعر الشراء</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">الكمية</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">المخزون</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold w-28">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((product) => {
                      const isSel = selectedId === product.ProductID;
                      return (
                        <tr
                          key={product.ProductID}
                          onClick={() => setSelectedId(product.ProductID)}
                          className={`cursor-pointer border-t border-neutral-700/40 transition-colors ${
                            isSel
                              ? "bg-blue-950/50"
                              : "hover:bg-neutral-800/30"
                          }`}
                        >
                          <td className="px-4 py-3 align-middle font-medium">
                            <HighlightText text={product.name} query={search} />
                          </td>
                          <td className="px-4 py-3 align-middle tabular-nums text-neutral-100">
                            {Number(product.price).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 align-middle tabular-nums text-neutral-400">
                            {(Number(product.purchase_price) || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 align-middle tabular-nums text-neutral-100">
                            {product.quantity}
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <StockBadge quantity={product.quantity} />
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <div className="flex items-center justify-start gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-500 active:bg-blue-700"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startEdit(product);
                                }}
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                className="inline-flex items-center justify-center rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-600 active:bg-red-800"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void remove(product.ProductID, product.name);
                                }}
                              >
                                حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Right Section: Form Area (Flex: shrink-0) */}
          <aside className="shrink-0 w-72 flex flex-col gap-3">
            {/* Total Inventory Card - Compact */}
            <div className="rounded-lg border border-blue-900/50 bg-gradient-to-br from-blue-950/60 to-neutral-950/80 px-4 py-3 text-center">
              <p className="text-xs font-medium text-neutral-400 uppercase">إجمالي المخزون</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-white">
                {totalInventoryValue.toFixed(2)}
              </p>
            </div>

            {/* New Product Form - Compact Layout */}
            <div className="flex flex-col rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wide mb-2">
                {editing ? "تعديل منتج" : "منتج جديد"}
              </h2>

              {/* Form Fields - Compact */}
              <div className="space-y-2">
                <div>
                  <label className="text-xs font-medium text-neutral-400 mb-0.5 block" htmlFor="product-name">
                    الاسم
                  </label>
                  <input
                    id="product-name"
                    className={`${inputClass} relative pointer-events-auto z-10`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="أدخل اسم المنتج"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-neutral-400 mb-0.5 block" htmlFor="product-price">
                      سعر البيع
                    </label>
                    <input
                      id="product-price"
                      type="text"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck="false"
                      className={`${inputClass} relative pointer-events-auto z-10`}
                      value={price}
                      onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-400 mb-0.5 block" htmlFor="product-purchase">
                      سعر الشراء
                    </label>
                    <input
                      id="product-purchase"
                      type="text"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck="false"
                      className={`${inputClass} relative pointer-events-auto z-10`}
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value.replace(/[^0-9.]/g, ""))}
                      placeholder="0.00"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-neutral-400 mb-0.5 block" htmlFor="product-qty">
                    الكمية
                  </label>
                  <input
                    id="product-qty"
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    className={`${inputClass} relative pointer-events-auto z-10`}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))}
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Action Buttons - Always Visible */}
              <div className="flex flex-col gap-1.5 mt-3 pt-2 border-t border-neutral-800">
                <Button
                  className="w-full rounded-lg bg-green-600 py-2 font-bold text-white text-sm transition hover:bg-green-500 active:bg-green-700"
                  onClick={save}
                >
                  {editing ? "حفظ التعديلات" : "إضافة المنتج"}
                </Button>

                {editing && (
                  <Button
                    className="w-full rounded-lg bg-neutral-700 py-2 font-medium text-white text-xs transition hover:bg-neutral-600 active:bg-neutral-800"
                    onClick={resetForm}
                  >
                    إلغاء التعديل
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </PageBody>
    </PageShell>
  );
}

export default ProductsPage;
