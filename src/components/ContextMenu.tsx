import { useEffect, useRef } from 'react';

interface ContextMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSetLimitedTime: () => void;
  onStartRetroactive: () => void;
  x: number;
  y: number;
}

export default function ContextMenu({ isOpen, onClose, onSetLimitedTime, onStartRetroactive, x, y }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={menuRef}
      className="fixed rounded-lg border border-neutral-700 bg-neutral-900 shadow-xl z-50"
      style={{ left: `${x}px`, top: `${y}px` }}
    >
      <div className="py-1">
        <button
          type="button"
          className="w-full px-4 py-2 text-right text-sm text-white hover:bg-neutral-800 transition-colors"
          onClick={() => {
            onSetLimitedTime();
            onClose();
          }}
        >
          تحديد وقت محدد
        </button>
        <button
          type="button"
          className="w-full px-4 py-2 text-right text-sm text-white hover:bg-neutral-800 transition-colors"
          onClick={() => {
            onStartRetroactive();
            onClose();
          }}
        >
          بدء اللعب بأثر رجعي
        </button>
      </div>
    </div>
  );
}
