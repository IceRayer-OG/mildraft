import { Skeleton } from "~/_components/ui/skeleton";

export default function LeagueLoading() {
  return (
    <div className="flex min-h-screen w-full flex-col gap-4 p-3 sm:p-4">
      <div className="flex items-center justify-between py-2">
        <Skeleton className="h-9 w-64 rounded-lg bg-muted" />
        <Skeleton className="size-10 rounded-full bg-muted" />
      </div>
      <Skeleton className="h-16 w-full rounded-lg bg-muted" />
      <Skeleton className="h-[60vh] w-full rounded-xl bg-muted" />
    </div>
  );
}
