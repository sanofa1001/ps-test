import { twMerge } from "tailwind-merge";
import { useLocation, useNavigate } from "react-router-dom";
import { RxCaretLeft, RxCaretRight, RxLockClosed, RxLockOpen1 } from "react-icons/rx";

import NotificationCenter from "./notifications/NotificationCenter";
import { useAuth } from "../context/AuthContext";

const dashboardRoutes = [
  "/",
  "/sessions",
  "/products",
  "/debts",
  "/reports",
  "/admin",
] as const;

interface HeaderProps {
  children?: React.ReactNode;
  className?: string;
  onPreviousClick?: () => void;
  onNextClick?: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
}

const Header: React.FC<HeaderProps> = ({
  children,
  className,
  onPreviousClick,
  onNextClick,
  previousDisabled,
  nextDisabled,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAppLocked, lockApp, requestUnlock } = useAuth();
  const currentIndex = dashboardRoutes.indexOf(
    location.pathname as (typeof dashboardRoutes)[number]
  );

  const handlePreviousClick = () => {
    if (onPreviousClick) {
      onPreviousClick();
      return;
    }

    if (currentIndex > 0) {
      navigate(dashboardRoutes[currentIndex - 1]);
    }
  };

  const handleNextClick = () => {
    if (onNextClick) {
      onNextClick();
      return;
    }

    if (currentIndex >= 0 && currentIndex < dashboardRoutes.length - 1) {
      navigate(dashboardRoutes[currentIndex + 1]);
    }
  };

  const isPreviousDisabled = previousDisabled ?? currentIndex <= 0;
  const isNextDisabled =
    nextDisabled ??
    (currentIndex < 0 || currentIndex >= dashboardRoutes.length - 1);

  return (
    <header
      dir="ltr"
      className={twMerge(
        "w-full rounded-t-xl rounded-b-none bg-gradient-to-b from-red-700 via-red-900 to-black px-4 py-3 shadow-lg sm:px-5 sm:py-4",
        className
      )}
    >
      <div className="relative flex min-h-[92px] items-center justify-center sm:min-h-[112px]">
        <div className="absolute end-3 top-1/2 z-20 -translate-y-1/2">
          <NotificationCenter />
        </div>

        <div className="absolute left-0 top-1 flex items-start gap-2">
          <button
            type="button"
            onClick={isAppLocked ? requestUnlock : lockApp}
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-black text-white transition hover:opacity-75 ${isAppLocked ? 'cursor-not-allowed opacity-60' : ''}`}
            aria-label={isAppLocked ? "التطبيق مقفول" : "قفل التطبيق"}
            title={isAppLocked ? "التطبيق مقفول - أدخل كلمة المرور لفتحه" : "قفل التطبيق"}
          >
            {isAppLocked ? <RxLockClosed size={20} /> : <RxLockOpen1 size={20} />}
          </button>
          <button
            type="button"
            onClick={handlePreviousClick}
            disabled={isPreviousDisabled}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white transition hover:opacity-75 disabled:pointer-events-none disabled:opacity-30"
            aria-label="السابق"
          >
            <RxCaretLeft size={26} />
          </button>
          <button
            type="button"
            onClick={handleNextClick}
            disabled={isNextDisabled}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white transition hover:opacity-75 disabled:pointer-events-none disabled:opacity-30"
            aria-label="التالي"
          >
            <RxCaretRight size={26} />
          </button>
        </div>

        <div className="mx-auto flex w-full items-center justify-center pb-1">
          {children}
        </div>
      </div>
    </header>
  );
};

export default Header;
