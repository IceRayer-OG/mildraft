"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { Button } from "~/_components/ui/button";

export default function LeagueError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("League route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-4 text-foreground">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-xl border border-border/50 bg-card/85 p-6 text-center shadow-xl backdrop-blur-md">
        <AlertTriangle className="size-8 text-amber-500" />
        <h2 className="text-xl font-bold tracking-tight">
          Unable to load league view
        </h2>
        <p className="text-sm text-muted-foreground">
          {error.message || "An error occurred while loading league data."}
        </p>
        <div className="flex items-center gap-3 pt-1">
          <Button onClick={() => reset()} className="cursor-pointer">
            Retry
          </Button>
          <Button variant="outline" asChild>
            <Link href="/league">Back to League</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
