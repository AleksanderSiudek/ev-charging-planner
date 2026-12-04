import { useCallback, useEffect } from 'react';
import { cancelReservation, createReservation, fetchReservations } from '../api';
import type { CreateReservationRequest } from '../types';
import { useAsyncAction } from './useAsyncAction';

const createAction = (signal: AbortSignal, request: CreateReservationRequest) =>
  createReservation(request, signal);

const cancelAction = (signal: AbortSignal, id: number) => cancelReservation(id, signal);

/** The reservation list plus the two things a user can do to it. The list is reloaded after every change. */
export function useReservations() {
  const list = useAsyncAction(fetchReservations);
  const create = useAsyncAction(createAction);
  const cancel = useAsyncAction(cancelAction);

  const { run: loadList } = list;
  const { run: runCreate } = create;
  const { run: runCancel } = cancel;

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const reload = useCallback(() => {
    void loadList();
  }, [loadList]);

  const createAndReload = useCallback(
    async (request: CreateReservationRequest) => {
      const created = await runCreate(request);
      if (created) await loadList();
      return created;
    },
    [runCreate, loadList],
  );

  const cancelAndReload = useCallback(
    async (id: number) => {
      const cancelled = await runCancel(id);
      // Reload even after a failure: the reservation may already be gone or changed.
      await loadList();
      return cancelled;
    },
    [runCancel, loadList],
  );

  return {
    reservations: list.data,
    loading: list.loading || (list.data === null && list.error === null),
    loadError: list.error,
    reload,
    create: createAndReload,
    creating: create.loading,
    createError: create.error,
    cancel: cancelAndReload,
    cancelling: cancel.loading,
    cancelError: cancel.error,
  };
}
