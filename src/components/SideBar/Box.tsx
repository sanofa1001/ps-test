import { twMerge } from "tailwind-merge";

interface BoxProps {
  children: React.ReactNode;
  className?: string;
}

const Box: React.FC<BoxProps> = ({ children, className }) => {
  return (
    <div
      className={twMerge(
        "h-fit w-full rounded-xl border border-white/5 bg-neutral-900 shadow-lg",
        className
      )}
    >
      {children}
    </div>
  );
};

export default Box;
