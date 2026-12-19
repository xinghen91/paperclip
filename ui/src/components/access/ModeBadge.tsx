import type { DeploymentExposure, DeploymentMode } from "@paperclipai/shared";
import { Badge } from "@/components/ui/badge";
import { tr } from "@/i18n";

export function ModeBadge({
  deploymentMode,
  deploymentExposure,
}: {
  deploymentMode?: DeploymentMode;
  deploymentExposure?: DeploymentExposure;
}) {
  if (!deploymentMode) return null;

  const label =
    deploymentMode === "local_trusted"
      ? tr("Local trusted")
      : deploymentExposure === "public"
        ? tr("Authenticated public")
        : tr("Authenticated private");

  return <Badge variant="outline">{label}</Badge>;
}
