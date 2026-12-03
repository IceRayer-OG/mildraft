import "server-only";

// Mailer utility
import { sendEmail } from "../utils/mailer";

// Database queries
import { getDraftPickEmails } from "~/app/_features/drafts/database/teamQueries";
import { getCurrentDraftPick } from "~/app/_features/drafts/database/queries";

// Types
import {
  type DraftPickEmailProps,
  type DraftTimeOutEmailData,
} from "../utils/emails";

// Emails
import DraftPickEmail from "~/emails/draft_pick";
import DraftPickTimeoutEmail from "~/emails/draft_pick_timeout";
import DraftStartEmail from "~/emails/draft_start";
import DraftReminderEmail from "~/emails/one_hour";

async function getLeagueEmails() {
  const draftPickEmails = await getDraftPickEmails();
  return draftPickEmails
    .filter((entry) => Boolean(entry.teamEmail))
    .map((entry) => `${entry.teamName} <${entry.teamEmail}>`);
}

export async function sendDraftStartEmail(pickingTeamName: string) {
  const emails = await getLeagueEmails();
  if (emails.length === 0) {
    console.warn("[EMAIL] No team email addresses configured for draft start.");
    return { data: null, error: null };
  }

  const { data, error } = await sendEmail({
    to: emails,
    subject: "2026 SVBB MiL Draft Start",
    react: DraftStartEmail({ pickingTeam: pickingTeamName }),
  });

  console.log("LOG: Sending draft start email...");
  return { data, error };
}

export async function sendPickDeadlineEmail(
  _pickingTeamName: string,
  draftId?: number,
) {
  const currentPick = await getCurrentDraftPick(draftId);
  if (!currentPick?.team?.email) {
    console.warn(
      `[EMAIL] Skipping pick deadline reminder: no email configured for team "${currentPick?.team?.name ?? "Unknown"}".`,
    );
    return { data: null, error: null };
  }

  const email = `${currentPick.team.name} <${currentPick.team.email}>`;
  const { data, error } = await sendEmail({
    to: email,
    subject: "2026 SVBB MiL Draft Pick Reminder",
    react: DraftReminderEmail({ timeRemaining: 1 }),
  });

  console.log("LOG: Sending pick deadline email...");
  return { data, error };
}

export async function sendPickTimeoutEmail(emailprops: DraftTimeOutEmailData) {
  const emails = await getLeagueEmails();
  if (emails.length === 0) {
    console.warn("[EMAIL] No team email addresses configured for pick timeout.");
    return { data: null, error: null };
  }

  const { data, error } = await sendEmail({
    to: emails,
    subject: "SVBB MiL Draft Pick Timed Out",
    react: DraftPickTimeoutEmail(emailprops),
  });

  console.log("LOG: Sending pick timeout email...");
  return { data, error };
}

export async function sendPickMadeEmail(emailprops: DraftPickEmailProps) {
  const emails = await getLeagueEmails();
  if (emails.length === 0) {
    console.warn("[EMAIL] No team email addresses configured for pick completion.");
    return { data: null, error: null };
  }

  const { data, error } = await sendEmail({
    to: emails,
    subject: "SVBB MiL Draft Pick Completed",
    react: DraftPickEmail(emailprops),
  });

  console.log("LOG: Sending pick made email...");
  return { data, error };
}

export async function sendDraftPauseEmail() {
  console.log("Sending draft pause email...");
}

export async function sendDraftResumeEmail() {
  console.log("LOG: Sending draft resume email...");
}

export async function sendDraftCompletionEmail() {
  console.log("LOG: Sending draft completion email...");
}

export async function sendDraftSummaryEmail() {
  console.log("LOG: Sending draft summary email...");
}
