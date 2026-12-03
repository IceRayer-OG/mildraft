import Link from "next/link";

import { Button } from "~/_components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-4 text-foreground">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-xl border border-border/50 bg-card/85 p-6 text-center shadow-xl backdrop-blur-md">
        <p className="font-mono text-sm font-semibold text-muted-foreground">
          404
        </p>
        <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          The page you are looking for doesn&apos;t exist or has moved.
        </p>
        <div className="flex items-center gap-3 pt-1">
          <Button asChild>
            <Link href="/league">League Hub</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
