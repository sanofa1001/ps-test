import { memo } from "react";

import type { OrderLine } from "../../hooks/useOrders";

interface OrdersListProps {
  orders: OrderLine[];
  total: number;
  onIncrement: (productId: number) => void;
  onDecrement: (productId: number) => void;
  onRemove: (productId: number) => void;
}

const OrdersList: React.FC<OrdersListProps> = ({
  orders,
  total,
  onIncrement,
  onDecrement,
  onRemove,
}) => {
  if (orders.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-800 px-4 py-10 text-center text-neutral-500">
        لا توجد طلبات
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pe-1">
        {orders.map((line) => (
          <div
            key={line.productId}
            className="rounded-lg border border-neutral-800 bg-neutral-900/80 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-right">
                <p className="truncate font-medium text-white">{line.name}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  سعر الوحدة: {line.price.toFixed(2)}
                </p>
              </div>
              <span className="tabular-nums text-sm text-neutral-300">
                {(line.price * line.qty).toFixed(2)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                className="text-sm text-red-400 hover:underline"
                onClick={() => onRemove(line.productId)}
              >
                إزالة
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="rounded bg-neutral-700 px-3 py-1 text-white hover:bg-neutral-600"
                  onClick={() => onDecrement(line.productId)}
                >
                  -
                </button>
                <span className="w-8 text-center tabular-nums text-white">
                  {line.qty}
                </span>
                <button
                  type="button"
                  className="rounded bg-neutral-700 px-3 py-1 text-white hover:bg-neutral-600"
                  onClick={() => onIncrement(line.productId)}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-neutral-800 pt-3 text-base font-semibold text-white">
        <span>الإجمالي</span>
        <span className="tabular-nums">{total.toFixed(2)}</span>
      </div>
    </div>
  );
};

const MemoizedOrdersList = memo(OrdersList);

export default MemoizedOrdersList;
