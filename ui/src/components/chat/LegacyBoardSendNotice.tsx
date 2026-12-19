import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import { tr } from "@/i18n";
export function LegacyBoardSendNotice({ onDiscard }: { onDiscard: () => void }) {
  return <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button size="sm" variant="outline">{tr("Discard saved delivery record")}</Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{tr("Discard saved delivery record?")}</AlertDialogTitle>
        <AlertDialogDescription>{tr("First check Activity. Discarding this browser record does not cancel an update that was already accepted. It lets you start a new update.")}{" "}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{tr("Keep record")}</AlertDialogCancel>
        <AlertDialogAction onClick={onDiscard}>{tr("Discard record")}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
