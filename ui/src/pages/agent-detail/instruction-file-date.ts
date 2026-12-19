import type { AgentInstructionsFileSummary } from "@paperclipai/shared";
import { formatDate } from "@/lib/utils";
import { tr } from "@/i18n";

/** Missing historical metadata must never become an invented creation date. */
export function instructionFileDateLabel(file?: Pick<AgentInstructionsFileSummary, "createdAt" | "updatedAt"> | null) {
  if (file?.updatedAt && Number.isFinite(Date.parse(file.updatedAt))) return tr("Last updated {{v0}}", { v0: formatDate(file.updatedAt) });
  if (file?.createdAt && Number.isFinite(Date.parse(file.createdAt))) return tr("Date created {{v0}}", { v0: formatDate(file.createdAt) });
  return tr("Date unavailable");
}
