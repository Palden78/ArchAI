import { create } from "zustand";
import { persist } from "zustand/middleware";

type SidebarState = {
  open: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
};

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      open: true,

      openSidebar: () => set({ open: true }),

      closeSidebar: () => set({ open: false }),

      toggleSidebar: () =>
        set((state) => ({ open: !state.open })),
    }),
    {
      name: "sidebar-ui-state", // localStorage key
      partialize: (state) => ({ open: state.open }),
    }
  )
);
