import { Skeleton } from "~/_components/ui/skeleton";
import { Button } from "~/_components/ui/button";
import { Separator } from "~/_components/ui/separator";

export function TeamsLoadingSkeleton() {
  return (
    <div className="flex items-center space-x-4">
      <Skeleton className="h-12 w-12 rounded-full bg-muted" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-62.5 bg-muted" />
      </div>
    </div>
  )
}

export function TeamsTableLoading() {
  return (
    <div className="flex flex-col grow size-full">
      <div className="h-12" >
        <Skeleton className="max-w-sm h-8 bg-muted" />
      </div>
      <div className="h-12 mb-2">
         <Skeleton className="h-12 mb-1 w-full bg-muted" />
         <Separator />
      </div>
      <div className="h-48 mt-2">
         <Skeleton className="h-24 w-full bg-muted" />
      </div>
      <div className="flex items-center justify-end space-x-2 py-4">
        <Button variant="secondary" size="sm" disabled>Prev</Button>
        <Button variant="secondary" size="sm" disabled>Next</Button>
      </div>
    </div>
  )
}