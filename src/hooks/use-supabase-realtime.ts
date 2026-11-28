'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

export interface UseSupabaseRealtimeOptions<T> {
  table: string;
  schema?: string;
  event?: RealtimeEvent;
  filter?: string; // e.g., "status=eq.available"
  initialData?: T[];
  primaryKey?: keyof T; // Key to match records for UPDATE and DELETE (default: 'id')
  orderBy?: { column: string; ascending?: boolean };
  onInsert?: (newItem: T) => void;
  onUpdate?: (updatedItem: T) => void;
  onDelete?: (oldItem: Partial<T>) => void;
  enabled?: boolean;
}

export interface UseSupabaseRealtimeResult<T> {
  data: T[];
  setData: React.Dispatch<React.SetStateAction<T[]>>;
  isLoading: boolean;
  error: Error | null;
  status: 'DISCONNECTED' | 'CONNECTING' | 'SUBSCRIBED' | 'TIMED_OUT' | 'CLOSED' | 'CHANNEL_ERROR';
  refetch: () => Promise<void>;
  channel: RealtimeChannel | null;
}

/**
 * Generic React Hook for real-time Postgres table subscriptions via Supabase Realtime (`postgres_changes`).
 *
 * Automatically keeps local state synchronized when items are inserted, updated, or deleted
 * without requiring a manual page refresh.
 *
 * @example
 * ```tsx
 * const { data: properties, isLoading } = useSupabaseRealtime<Property>({
 *   table: 'properties',
 *   filter: 'status=eq.available',
 *   initialData: initialProperties,
 * });
 * ```
 */
export function useSupabaseRealtime<T extends Record<string, any>>({
  table,
  schema = 'public',
  event = '*',
  filter,
  initialData = [],
  primaryKey = 'id' as keyof T,
  orderBy,
  onInsert,
  onUpdate,
  onDelete,
  enabled = true,
}: UseSupabaseRealtimeOptions<T>): UseSupabaseRealtimeResult<T> {
  const [data, setData] = useState<T[]>(initialData);
  const [isLoading, setIsLoading] = useState<boolean>(!initialData.length && enabled);
  const [error, setError] = useState<Error | null>(null);
  const [status, setStatus] = useState<UseSupabaseRealtimeResult<T>['status']>('DISCONNECTED');
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Keep latest callbacks in refs to avoid recreating subscriptions on callback changes
  const onInsertRef = useRef(onInsert);
  const onUpdateRef = useRef(onUpdate);
  const onDeleteRef = useRef(onDelete);

  useEffect(() => {
    onInsertRef.current = onInsert;
    onUpdateRef.current = onUpdate;
    onDeleteRef.current = onDelete;
  }, [onInsert, onUpdate, onDelete]);

  // Sync state if initialData changes externally
  useEffect(() => {
    if (initialData && initialData.length > 0) {
      setData(initialData);
    }
  }, [initialData]);

  // Fetch data directly from Supabase table
  const fetchTableData = useCallback(async () => {
    if (!isSupabaseConfigured() || !enabled) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      let query = supabase.from(table).select('*');

      if (filter) {
        // Simple filter parsing e.g. "status=eq.available"
        const [column, opVal] = filter.split('=');
        if (column && opVal) {
          const [operator, value] = opVal.includes('.') ? opVal.split('.') : ['eq', opVal];
          if (operator === 'eq') {
            query = query.eq(column, value);
          } else if (operator === 'neq') {
            query = query.neq(column, value);
          }
        }
      }

      if (orderBy) {
        query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true });
      }

      const { data: fetchedData, error: fetchError } = await query;

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      if (fetchedData) {
        setData(fetchedData as unknown as T[]);
      }
    } catch (err: any) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [table, filter, enabled, orderBy]);

  // Setup real-time listener
  useEffect(() => {
    if (!enabled || !table) {
      return;
    }

    if (!isSupabaseConfigured()) {
      return;
    }

    // Initial fetch if no initialData provided
    if (!initialData || initialData.length === 0) {
      fetchTableData();
    }

    const channelName = `realtime:${table}:${filter || 'all'}-${Date.now()}`;
    setStatus('CONNECTING');

    const channel = supabase.channel(channelName);
    channelRef.current = channel;

    // Build postgres_changes configuration
    const changeConfig: {
      event: RealtimeEvent;
      schema: string;
      table: string;
      filter?: string;
    } = {
      event,
      schema,
      table,
    };

    if (filter) {
      changeConfig.filter = filter;
    }

    channel
      .on(
        'postgres_changes',
        changeConfig,
        (payload: RealtimePostgresChangesPayload<T>) => {
          const eventType = payload.eventType;

          if (eventType === 'INSERT') {
            const newItem = payload.new as T;
            setData((prevData) => {
              // Avoid duplicate insertion
              const exists = prevData.some(
                (item) => item[primaryKey] === newItem[primaryKey]
              );
              if (exists) {
                return prevData.map((item) =>
                  item[primaryKey] === newItem[primaryKey] ? newItem : item
                );
              }
              // Prepend newly added item so it appears immediately on top
              return [newItem, ...prevData];
            });

            if (onInsertRef.current) {
              onInsertRef.current(newItem);
            }
          } else if (eventType === 'UPDATE') {
            const updatedItem = payload.new as T;
            setData((prevData) =>
              prevData.map((item) =>
                item[primaryKey] === updatedItem[primaryKey] ? updatedItem : item
              )
            );

            if (onUpdateRef.current) {
              onUpdateRef.current(updatedItem);
            }
          } else if (eventType === 'DELETE') {
            const oldRecord = payload.old as Partial<T>;
            const oldId = oldRecord[primaryKey];
            setData((prevData) =>
              prevData.filter((item) => item[primaryKey] !== oldId)
            );

            if (onDeleteRef.current) {
              onDeleteRef.current(oldRecord);
            }
          }
        }
      )
      .subscribe((subscriptionStatus) => {
        if (subscriptionStatus === 'SUBSCRIBED') {
          setStatus('SUBSCRIBED');
        } else if (subscriptionStatus === 'CLOSED') {
          setStatus('CLOSED');
        } else if (subscriptionStatus === 'CHANNEL_ERROR') {
          setStatus('CHANNEL_ERROR');
        } else if (subscriptionStatus === 'TIMED_OUT') {
          setStatus('TIMED_OUT');
        }
      });

    return () => {
      setStatus('DISCONNECTED');
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [table, schema, event, filter, enabled, primaryKey, fetchTableData, initialData]);

  return {
    data,
    setData,
    isLoading,
    error,
    status,
    refetch: fetchTableData,
    channel: channelRef.current,
  };
}

export default useSupabaseRealtime;
