// React
import { use } from "react";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Shield } from "lucide-react";

// UI Components
import { ScrollArea } from "~/_components/ui/scroll-area";
import { Badge } from "~/_components/ui/badge";

// Types
import { type Post } from "~/app/_features/posts/utils/posts";

export default function Posts({
  posts,
}: {
  posts: Promise<Post[]>;
}) {
  const allPosts = posts ? use(posts) : [];

  if (!allPosts || allPosts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center rounded-xl bg-card/60 dark:bg-white/5 border border-border/40 dark:border-white/10 text-muted-foreground gap-2">
        <MessageSquare className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">No Announcements Yet</p>
        <p className="text-xs text-muted-foreground">
          Share updates, trade blocks, or league news with everyone.
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-80 w-full pr-3">
      <div className="flex flex-col gap-2.5">
        {allPosts.map((post) => {
          const timeAgo = post.createdAt
            ? formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })
            : null;

          return (
            <div
              key={post.id}
              className="flex flex-col gap-1.5 p-3 rounded-xl bg-card/60 dark:bg-white/5 border border-border/40 dark:border-white/10 hover:bg-card/80 dark:hover:bg-white/10 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="bg-accent/80 dark:bg-white/10 text-foreground dark:text-white border-border/60 dark:border-white/20 text-xs font-normal flex items-center gap-1 px-1.5 py-0.5"
                >
                  {post.teamName ? (
                    <>
                      <span>⚾</span>
                      <span className="truncate max-w-28">{post.teamName}</span>
                    </>
                  ) : (
                    <>
                      <Shield className="size-3 text-amber-500 dark:text-amber-400" />
                      <span>Commissioner</span>
                    </>
                  )}
                </Badge>
                {timeAgo && (
                  <span className="text-[11px] text-muted-foreground font-normal shrink-0">
                    {timeAgo}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1 pt-0.5">
                <p className="text-sm font-semibold text-foreground leading-snug">
                  {post.title}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line wrap-break-words">
                  {post.body}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
