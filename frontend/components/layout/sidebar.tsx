"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, Brain, Gauge, Info, ListTree } from "lucide-react";

import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Dashboard", icon: Gauge },
  { href: "/processes", label: "Processes", icon: ListTree },
  { href: "/alerts", label: "Alerts", icon: Bell },
  { href: "/ai-insights", label: "AI Insights", icon: Brain },
  { href: "/system-info", label: "System Info", icon: Info },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-line bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-line px-5">
        <Activity className="h-7 w-7 text-accent" />
        <div>
          <div className="text-lg font-semibold text-ink">Pulse</div>
          <div className="text-xs text-slate-500">System diagnostics</div>
        </div>
      </div>
      <nav className="space-y-1 p-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-slate-600 transition",
                active && "bg-teal-50 text-accent",
                !active && "hover:bg-slate-50 hover:text-ink",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

