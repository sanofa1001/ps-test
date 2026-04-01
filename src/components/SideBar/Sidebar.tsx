import { useMemo } from "react";
import { useLocation } from "react-router-dom";

import { HiHome } from "react-icons/hi";
import { IoSettingsOutline } from "react-icons/io5";
import {
  MdAssessment,
  MdHistory,
  MdInventory2,
  MdMoneyOffCsred,
} from "react-icons/md";

import { labels } from "../../../common/constants";

import Box from "./Box";
import Library from "./Library";
import SidebarItem from "./SidebarItem";

function Sidebar() {
  const location = useLocation();

  const routes = useMemo(
    () => [
      {
        icon: HiHome,
        label: labels.home,
        active: location.pathname === "/",
        href: "/",
      },
      {
        icon: MdHistory,
        label: labels.sessions,
        active: location.pathname === "/sessions",
        href: "/sessions",
      },
      {
        icon: MdInventory2,
        label: labels.products,
        active: location.pathname === "/products",
        href: "/products",
      },
      {
        icon: MdMoneyOffCsred,
        label: labels.debts,
        active: location.pathname === "/debts",
        href: "/debts",
      },
      {
        icon: MdAssessment,
        label: labels.reports,
        active: location.pathname === "/reports",
        href: "/reports",
      },
    ],
    [location.pathname]
  );

  return (
    <aside className="h-screen w-[240px] min-w-[240px] max-w-[240px] bg-neutral-950 p-2 border-r border-neutral-800">
      <div className="flex h-full flex-col justify-between rounded-xl bg-neutral-900 p-3 shadow-lg">

        {/* 🔥 Top */}
        <div className="flex flex-col gap-y-3 overflow-hidden">

          {/* Logo */}
          <div className="text-center text-white font-bold text-lg mb-2">
            PS Manager
          </div>

          <Box className="border-0 bg-transparent shadow-none">
            <div className="flex flex-col gap-y-2">
              {routes.map((item) => (
                <SidebarItem key={item.href} {...item} />
              ))}
            </div>
          </Box>

          {/* Library */}
          <Box className="flex-1 overflow-auto border-white/5 bg-black/10 shadow-none rounded-lg">
            <Library />
          </Box>
        </div>

        {/* Bottom */}
        <Box className="mt-3 border-0 bg-transparent shadow-none">
          <SidebarItem
            icon={IoSettingsOutline}
            label={labels.admin}
            active={location.pathname === "/admin"}
            href="/admin"
          />
        </Box>
      </div>
    </aside>
  );
}

export default Sidebar;