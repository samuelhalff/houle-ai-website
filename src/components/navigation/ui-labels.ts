"use client";
import { usePathname } from "next/navigation";
import { navUi, type NavUi } from "./nav-labels";

export { NAV_UI, navUi, type NavUi } from "./nav-labels";

/** Same, from the current URL (/<locale>/...). */
export function useNavUi(): NavUi {
  const pathname = usePathname();
  return navUi((pathname || "").split("/")[1]);
}
