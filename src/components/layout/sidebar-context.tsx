"use client";

import * as React from "react";

/** True while the desktop sidebar is collapsed to its icon rail. */
export const SidebarCollapsedContext = React.createContext(false);

export function useSidebarCollapsed() {
  return React.useContext(SidebarCollapsedContext);
}
