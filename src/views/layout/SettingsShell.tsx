"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, UserCog, Shield } from "lucide-react";

export function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const tabs = [
    { href: "/settings", label: "Profile Update", icon: UserCog },
    { href: "/account/privacy", label: "Account & Privacy", icon: Shield },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#DCD6C8] pb-4">
        <div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#184638] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Workspace
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#184638]">Settings</h1>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <nav aria-label="Settings navigation" className="space-y-1 lg:col-span-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#184638] text-white"
                    : "bg-white text-[#16221E] border border-[#DCD6C8] hover:bg-[#F1EDE4]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
