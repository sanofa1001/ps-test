import { IconType } from "react-icons";
import { Link } from "react-router-dom";
import { twMerge } from "tailwind-merge";

interface SidebarItemProps {
  icon: IconType;
  label: string;
  active?: boolean;
  href: string;
}

const SidebarItem: React.FC<SidebarItemProps> = ({
  icon: Icon,
  label,
  active,
  href,
}) => {
  return (
    <Link
      to={href}
      dir="ltr"
      className={twMerge(
        "flex h-auto w-full flex-row items-center gap-3 rounded-xl px-2 py-2 text-base font-medium text-neutral-400 transition hover:bg-neutral-800 hover:text-white",
        active && "bg-neutral-800 text-white"
      )}
    >
      <Icon size={20} className="shrink-0" />
      <p className="w-full truncate text-right" dir="rtl">
        {label}
      </p>
    </Link>
  );
};

export default SidebarItem;
