import { IPC } from '../../common/constants';

export type LegacyOrMatrixPrice =
  | { price: number }
  | { single: number; dual: number };

interface StoredPricingData {
  prices?: Record<string, LegacyOrMatrixPrice>;
}

function isLegacyPrice(
  value: LegacyOrMatrixPrice
): value is { price: number } {
  return "price" in value && typeof value.price === "number";
}

function isMatrixPrice(
  value: LegacyOrMatrixPrice
): value is { single: number; dual: number } {
  return "single" in value && "dual" in value;
}

/** Get pricing data from main process via IPC */
async function getPricingData(): Promise<StoredPricingData | undefined> {
  try {
    const res = await window.ipcRenderer.invoke(IPC.getPricingSettings);
    if (res && typeof res === 'object' && 'code' in res && res.code === 1) {
      return { prices: res.msg as Record<string, LegacyOrMatrixPrice> };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/** Hourly rate for session billing (فردي = 1 لاعب، ثنائي = 2) */
export async function calculateHourlyPrice(
  PlayStationType: string,
  playersNumber: number
): Promise<number> {
  const data = await getPricingData();
  const p = data?.prices?.[PlayStationType] as LegacyOrMatrixPrice | undefined;
  if (!p) return 0;

  if (isLegacyPrice(p)) {
    if (playersNumber <= 1) return p.price;
    if (playersNumber === 2) return p.price;
    return p.price + (playersNumber >= 3 ? 5 : 0) + (playersNumber >= 4 ? 5 : 0);
  }

  if (!isMatrixPrice(p)) return 0;

  const dual = playersNumber >= 2;
  return dual ? p.dual : p.single;
}

/** Default سعر/ساعة للعرض في الجدول عند إنشاء جهاز (يستخدم فردي) */
export async function handleHourlyPriceChange(PlayStationType: string): Promise<number> {
  try {
    const data = await getPricingData();
    const p = data?.prices?.[PlayStationType] as LegacyOrMatrixPrice | undefined;
    if (!p) return 0;
    if (isLegacyPrice(p)) return p.price;
    if (!isMatrixPrice(p)) return 0;
    return p.single ?? 0;
  } catch {
    return 0;
  }
}

/** Synchronous version for IPC handlers (main process only) */
export function calculateHourlyPriceSync(
  pricingData: any,
  PlayStationType: string,
  playersNumber: number
): number {
  const p = pricingData?.prices?.[PlayStationType] as LegacyOrMatrixPrice | undefined;
  if (!p) return 0;

  if (isLegacyPrice(p)) {
    if (playersNumber <= 1) return p.price;
    if (playersNumber === 2) return p.price;
    return p.price + (playersNumber >= 3 ? 5 : 0) + (playersNumber >= 4 ? 5 : 0);
  }

  if (!isMatrixPrice(p)) return 0;

  const dual = playersNumber >= 2;
  return dual ? p.dual : p.single;
}
