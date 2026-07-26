"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

interface TopNavProps {
  search: string;
  onSearch: (q: string) => void;
}

export function TopNav({ search, onSearch }: TopNavProps) {
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/94 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-6">
        <span className="text-base font-bold tracking-tight">JobTracker</span>
        <div className="flex items-center gap-3">
          <Input
            type="search"
            placeholder="Search applications..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="w-[220px] text-sm"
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
