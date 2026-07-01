/**
 * Layout.tsx — Main application shell with navigation sidebar.
 */

import { NavLink, Outlet } from "react-router-dom";
import { Users, LayoutDashboard, Settings, Inbox, KanbanSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/contacts", label: "Contacts", icon: <Users className="h-4 w-4" /> },
  { to: "/pipeline", label: "Pipeline", icon: <KanbanSquare className="h-4 w-4" /> },
  { to: "/dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" />, disabled: true },
  { to: "/ingest", label: "Ingest", icon: <Inbox className="h-4 w-4" />, disabled: true },
  { to: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

export function Layout() {
  return (
    <div className="flex h-screen bg-background">
      <aside className="w-56 border-r bg-card flex flex-col">
        <div className="h-14 flex items-center px-4 border-b">
          <span className="font-semibold text-sm tracking-tight">Founder CRM</span>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-1">
          {NAV_ITEMS.map((item) =>
            item.disabled ? (
              <div key={item.to}
                className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-muted-foreground cursor-not-allowed opacity-50"
                title="Coming soon">
                {item.icon}
                {item.label}
              </div>
            ) : (
              <NavLink key={item.to} to={item.to}
                className={({ isActive }) =>
                  cn("flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                    isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")
                }>
                {item.icon}
                {item.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="px-4 py-3 border-t">
          <p className="text-xs text-muted-foreground">M2 — Core CRM</p>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
