import React from "react";
import { twMerge } from "tailwind-merge";

interface OpsProps {
  children?: React.ReactNode;
  className?: string;
  title: string;
}
const Ops: React.FC<OpsProps> = ({ children, className, title }) => {
  return (
    <div
      className={twMerge(
        `h-fit w-full rounded-md border-2 border-b-black border-neutral-900 bg-transparent`,
        className
      )}
    >
      <h1 className="w-full p-3 text-right text-xl font-semibold text-neutral-500 md:text-2xl">
        {title}
      </h1>
      {children}
    </div>
  );
};

export default Ops;
