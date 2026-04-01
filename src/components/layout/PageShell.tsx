import { twMerge } from "tailwind-merge";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  dir?: "ltr" | "rtl";
}

interface PageBodyProps {
  children: React.ReactNode;
  className?: string;
}

export function PageShell({ children, className, dir }: PageShellProps) {
  return (
    <div
      className={twMerge(
        "flex h-full min-h-0 w-full min-w-0 flex-1 flex-col bg-neutral-950 p-2 sm:p-3",
        className
      )}
      dir={dir}
    >
      {children}
    </div>
  );
}

export function PageBody({ children, className }: PageBodyProps) {
  return (
    <div
      className={twMerge(
        "min-h-0 min-w-0 flex-1 overflow-hidden rounded-b-xl rounded-t-none bg-gradient-to-t from-neutral-950 to-black shadow-lg",
        className
      )}
    >
      {children}
    </div>
  );
}
