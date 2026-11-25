import { useCallback, useOptimistic, useTransition } from "react";
import type { ApplicationStatus } from "@/lib/validation";

type StatusMap = Record<string, ApplicationStatus>;

/**
 * Saves status changes. `savingStatus` holds the chosen status of every
 * application still being saved; entries disappear when the save has finished,
 * or has failed, and the table shows the stored status again.
 */
export function useStatusChange(
  save: (id: string, status: ApplicationStatus) => Promise<void>,
  onError: (error: unknown) => void,
) {
  const [, startTransition] = useTransition();
  const [savingStatus, addSaving] = useOptimistic(
    {} as StatusMap,
    (current: StatusMap, [id, status]: [string, ApplicationStatus]) => ({
      ...current,
      [id]: status,
    }),
  );

  const changeStatus = useCallback(
    (id: string, status: ApplicationStatus) => {
      startTransition(async () => {
        addSaving([id, status]);
        try {
          await save(id, status);
        } catch (error) {
          onError(error);
        }
      });
    },
    [save, onError, addSaving],
  );

  return { savingStatus, changeStatus };
}
