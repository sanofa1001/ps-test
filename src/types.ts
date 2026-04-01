export const enum PlaystationType {
  PS3 = 'PS3',
  PS4 = 'PS4',
  PS5 = 'PS5',
}

export type DeviceStatus = 'available' | 'busy' | 'maintenance';

export interface Playstation {
  PlayStationID: number;
  PlayStationName: string;
  PlayStationType: PlaystationType;
  IsAvailable: number | boolean;
  HourlyPrice: number;
  DeviceStatus?: DeviceStatus;
  TimerStartedAt?: string | null;
  TimerPausedAt?: string | null;
  TimerAccumulatedSec?: number | null;
  IsTimerPaused?: number | boolean;
}

export interface ProductRow {
  ProductID: number;
  name: string;
  price: number;
  quantity: number;
  category?: string | null;
  /** سعر الشراء (لحساب قيمة المخزون) */
  purchase_price?: number;
}

export interface DebtRow {
  DebtID: number;
  customerName: string;
  phone: string | null;
  amount: number;
  reason: string;
  date: string;
  status: 'paid' | 'unpaid';
  invoice_id: number | null;
}

export interface SessionHistoryRow {
  SessionID: number;
  StartTime: string;
  EndTime: string;
  PlayStationID: number;
  PlayersNumber: number;
  DurationMinutes?: number;
  SessionCost?: number;
  PlayStationName?: string;
  PlayStationType?: string;
  orders?: SessionOrder[];
  segments?: SessionSegment[];
}

export interface SessionOrder {
  productId: number;
  productName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SessionSegment {
  segmentId: number;
  startTime: string;
  endTime: string | null;
  playerMode: 1 | 4;
  hourlyRate: number;
  segmentCost: number | null;
  durationMinutes?: number;
}

export interface ReportsSummary {
  dailyIncome: number;
  sessionsToday: number;
  productSales: number;
  unpaidDebtsTotal: number;
  totalSessionsAllTime: number;
  topDeviceName: string | null;
  topDeviceSessions: number;
  topProductName: string | null;
  topProductQty: number;
}

export type PricingMatrix = Record<string, { single: number; dual: number }>;
