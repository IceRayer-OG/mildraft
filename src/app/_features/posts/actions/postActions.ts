"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "~/lib/auth";
import { createAPost, getLeaguePosts } from "../database/queries";
import {
  createPostSchema,
  type CreatePost,
  type Post,
} from "~/app/_features/posts/utils/posts";

export async function createAPostAction(formPostData: {
  title: string;
  body: string;
}) {
  const userId = await requireAuth();
  const parsed = createPostSchema.parse({
    title: formPostData.title,
    body: formPostData.body,
    leagueId: 1,
  });

  await createAPost(parsed, userId);
  revalidatePath("/league");
}

export async function createPostAction(
  previousState: {
    status: string;
    message: string;
    data: CreatePost;
  },
  formPostData: FormData,
) {
  const userId = await requireAuth();
  const rawTitle = formPostData.get("title");
  const rawBody = formPostData.get("body");
  const parsed = createPostSchema.safeParse({
    title: typeof rawTitle === "string" ? rawTitle : "",
    body: typeof rawBody === "string" ? rawBody : "",
    leagueId: 1,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid post content",
      data: previousState.data,
    };
  }

  await createAPost(parsed.data, userId);
  revalidatePath("/league");
  return {
    status: "success",
    message: "Post created",
    data: parsed.data,
  };
}

export async function getLeaguePostsAction(): Promise<Post[]> {
  await requireAuth();

  const leaguePosts = await getLeaguePosts();
  if (!leaguePosts) {
    throw new Error("Error getting league posts");
  }
  return leaguePosts as Post[];
}
