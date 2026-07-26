"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function TopNav({
  onSearch,
  onNew,
}: {
  onSearch?: (q: string) => void;
  onNew?: () => void;
}) {
  const [q, setQ] = useState("");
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
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              onSearch?.(e.target.value);
            }}
            className="w-[220px] text-sm"
          />
          <Button onClick={onNew} className="gap-1.5">
            <Plus className="size-4" />
            New Application
          </Button>
          <Button variant="ghost" size="sm" onClick={handleSignOut} title="Sign out">
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
