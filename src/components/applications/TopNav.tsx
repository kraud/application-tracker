"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

interface TopNavProps {
  search: string;
  onSearch: (q: string) => void;
}

export function TopNav({ search, onSearch }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/94 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-(--page-max-width) items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <span className="text-base font-bold tracking-tight">JobTracker</span>
          <nav className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className={`text-sm px-3 py-1.5 rounded-md transition-colors ${
                pathname === "/dashboard"
                  ? "text-foreground font-medium bg-accent"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/dashboard/cvs"
              className={`text-sm px-3 py-1.5 rounded-md transition-colors ${
                pathname === "/dashboard/cvs"
                  ? "text-foreground font-medium bg-accent"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              CV Library
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Input
            type="search"
            placeholder="Search applications..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="w-[220px] text-sm max-[920px]:w-[120px]"
          />
          <Button variant="ghost" size="sm" onClick={handleSignOut} title="Sign out">
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
