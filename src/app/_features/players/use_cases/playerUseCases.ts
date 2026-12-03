import "server-only";

// Node & React
import { Readable } from "stream";
import ExcelJS from "exceljs";

import {
  checkCommissionerAuthorization,
  requireAuth,
} from "~/lib/auth";

// Database
import { db } from "~/server/db";
import { settings } from "~/server/db/schema";

// Import Types
import { type Players, type ProPlayers } from "../utils/players";

// Import Database Queries
import { getFreeAgents, loadProspectPlayers } from "../database/queries";
import { fetchAllProspectsFromMlb } from "../utils/mlbSync";

function cellToString(val: unknown): string {
  if (val == null) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (
    typeof val === "object" &&
    "text" in val &&
    typeof (val).text === "string"
  ) {
    return (val as { text: string }).text;
  }
  return "";
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXCEL_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
  "",
]);

export async function getFreeAgentsUseCase(): Promise<Players[]> {
  await requireAuth();
  const freeAgents = await getFreeAgents();
  return freeAgents as Players[];
}

export async function loadProspectPlayersUseCase(loadFile: File) {
  await checkCommissionerAuthorization();

  const response = {
    status: "",
    message: "",
  };

  const draftablePlayerFile = loadFile;
  if (!(draftablePlayerFile instanceof File) || draftablePlayerFile.size === 0) {
    response.status = "error";
    response.message = "No file uploaded";
    return response;
  }

  if (draftablePlayerFile.size > MAX_UPLOAD_BYTES) {
    response.status = "error";
    response.message = "Excel file must be 5 MB or smaller";
    return response;
  }

  const lowerName = draftablePlayerFile.name.toLowerCase();
  if (
    !lowerName.endsWith(".xlsx") ||
    !ALLOWED_EXCEL_TYPES.has(draftablePlayerFile.type)
  ) {
    response.status = "error";
    response.message = "Only .xlsx spreadsheet files are supported";
    return response;
  }

  // 1. Convert File to Stream
  const bytes = await draftablePlayerFile.arrayBuffer();
  const stream = Readable.from(Buffer.from(bytes));

  // 2. Parse Excel
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.read(stream);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    response.status = "error";
    response.message = "No sheets found in the Excel file";
    return response;
  }

  // 3. Convert to JSON
  const headers: string[] = [];
  const headerRow = worksheet.getRow(1);
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = cellToString(cell.value).trim();
  });

  const rawData: Record<string, unknown>[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header row
    const rowObj: Record<string, unknown> = {};
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const header = headers[colNumber];
      if (header) {
        rowObj[header] = cell.value;
      }
    });
    rawData.push(rowObj);
  });

  if (rawData.length === 0) {
    response.status = "error";
    response.message = "Sheet is empty";
    return response;
  }

  console.log("Raw Data:", rawData);

  const dataToInsert = rawData.map((row) => {
      const rawHeightWeight = cellToString(row['Height / Weight']);
      const rawEta = cellToString(row['eta']).trim();
      const numberedETA = (rawEta === '-' || rawEta === '') ? null : rawEta;
      const [h, w] = rawHeightWeight.split('/').map(s => s.trim());
			const numericWeight = w ? parseInt(w.replace(/\D/g, ''), 10) : null;
			const positionsPlayed = cellToString(row['Position']).split('/').map(s => s.trim()).filter(Boolean);

			return {
        rank: Number(row['Top 100 Rank']) || null,
        teamRank: Number(row['Team Rank']) || null,
        draftRank: Number(row['Draft Rank']) || null,
        playerName: cellToString(row['Player']),
        position: positionsPlayed as ProPlayers['position'],
        team: cellToString(row['Team']),
        level: cellToString(row['Level']),
        eta: numberedETA,
        age: Number(row['Age']) || null,
        height: h ?? '',
        weight: numericWeight || null,
        bats: (row['Bats'] ?? '') as "R" | "L" | "B" | "S",
        throws: (row['Throws'] ?? '') as "R" | "L" | "B" | "S",
      } as ProPlayers;
	});
 
  
	// For debugging, we'll console log the info to load
	// console.log("Data to insert:", dataToInsert);
  // console.log("Loading prospect players from file:", loadFile.name);

	// 4. Load Data into Database
	try {
		await loadProspectPlayers(dataToInsert);
		response.status = "success";
		response.message = "Prospect players loaded successfully";
	} catch (error) {
		response.status = "error";
		response.message = "Error loading prospect players into database";
		console.error("Error loading prospect players:", error);
	}

  return response;
}

export async function syncProspectsFromMlbUseCase(syncYear?: number) {
  await checkCommissionerAuthorization();

  const response = {
    status: "",
    message: "",
    count: 0,
  };

  try {
    const settingsList = await db.select().from(settings).limit(1);
    const leagueSettings = settingsList[0];
    const maxCareerAtBats = leagueSettings?.maxCareerAtBats ?? 130;
    const maxCareerInningsPitched = leagueSettings?.maxCareerInningsPitched
      ? parseFloat(leagueSettings.maxCareerInningsPitched)
      : 50.0;

    const year = syncYear ?? new Date().getFullYear();
    const prospects = await fetchAllProspectsFromMlb({
      year,
      maxCareerAtBats,
      maxCareerInningsPitched,
    });

    if (prospects.length === 0) {
      response.status = "error";
      response.message = `No prospect data returned from MLB Pipeline for year ${year}`;
      return response;
    }

    await loadProspectPlayers(prospects);

    response.status = "success";
    response.message = `Successfully synced ${prospects.length} prospects from MLB Pipeline for ${year}.`;
    response.count = prospects.length;
  } catch (error) {
    console.error("Error syncing prospects from MLB:", error);
    response.status = "error";
    response.message =
      error instanceof Error ? error.message : "Error syncing prospects from MLB";
  }

  return response;
}