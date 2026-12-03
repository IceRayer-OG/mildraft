"use server";

import { revalidatePath } from "next/cache";
import z from "zod";

import {
  getFreeAgentsUseCase,
  loadProspectPlayersUseCase,
  syncProspectsFromMlbUseCase,
} from "../use_cases/playerUseCases";

const syncYearSchema = z.number().int().min(2020).max(2100).optional();
const excelFileSchema = z.custom<File>(
  (val): val is File => val instanceof File && val.size > 0,
  "Please choose an Excel (.xlsx) file to upload",
);

export async function getFreeAgentsAction() {
  return getFreeAgentsUseCase();
}

export async function loadProspectPlayersAction(
  previousState: { status: string; message: string },
  formData: FormData,
) {
  const parsedFile = excelFileSchema.safeParse(formData.get("excelFile"));
  if (!parsedFile.success) {
    return {
      status: "error",
      message: parsedFile.error.issues[0]?.message ?? "No file uploaded",
    };
  }

  const response = await loadProspectPlayersUseCase(parsedFile.data);
  revalidatePath("/league/draft");
  revalidatePath("/league/players");
  return response;
}

export async function syncProspectsAction(year?: number) {
  const parsedYear = syncYearSchema.safeParse(year);
  if (!parsedYear.success) {
    return {
      status: "error",
      message: "Invalid sync year",
      count: 0,
    };
  }

  const response = await syncProspectsFromMlbUseCase(parsedYear.data);
  revalidatePath("/league/draft");
  revalidatePath("/league/players");
  return response;
}
