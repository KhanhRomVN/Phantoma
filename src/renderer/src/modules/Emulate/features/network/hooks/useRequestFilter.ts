/**
 * ------------------------------------------------------------------
 * useRequestFilter
 * ------------------------------------------------------------------
 * Hook quản lý bộ lọc network requests trong Inspector.
 *
 * Các hooks chính:
 * - useRequestFilter() : Quản lý filter state và các toggle actions
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useCallback } from 'react';

// ── Types ──
import { InspectorFilter } from '../types/filter.types';

// ── Constants ──
import { DEFAULT_FILTER_STATE } from '../../../shared/constants/defaults';

// ─── Types ──────────────────────────────────────────────────────────────
interface UseRequestFilterOptions {
  initialFilter?: InspectorFilter;
  onFilterChange?: (filter: InspectorFilter) => void;
}

// ─── Hook ───────────────────────────────────────────────────────────────
export function useRequestFilter(options: UseRequestFilterOptions = {}) {
  const { initialFilter = DEFAULT_FILTER_STATE, onFilterChange } = options;

  // ── State ──
  const [filter, setFilter] = useState<InspectorFilter>(initialFilter);
  const [searchTerm, setSearchTerm] = useState('');

  // ── Callbacks ──
  const updateFilter = useCallback(
    (newFilter: InspectorFilter | ((prev: InspectorFilter) => InspectorFilter)) => {
      setFilter((prev) => {
        const result = typeof newFilter === 'function' ? newFilter(prev) : newFilter;
        onFilterChange?.(result);
        return result;
      });
    },
    [onFilterChange],
  );

  const resetFilter = useCallback(() => {
    setFilter(DEFAULT_FILTER_STATE);
    setSearchTerm('');
  }, []);

  const toggleMethod = useCallback(
    (method: keyof InspectorFilter['methods']) => {
      updateFilter((prev) => ({
        ...prev,
        methods: {
          ...prev.methods,
          [method]: !prev.methods[method],
        },
      }));
    },
    [updateFilter],
  );

  const toggleStatus = useCallback(
    (status: number) => {
      updateFilter((prev) => ({
        ...prev,
        status: {
          ...prev.status,
          [status]: !prev.status[status],
        },
      }));
    },
    [updateFilter],
  );

  const toggleType = useCallback(
    (type: keyof InspectorFilter['type']) => {
      updateFilter((prev) => ({
        ...prev,
        type: {
          ...prev.type,
          [type]: !prev.type[type],
        },
      }));
    },
    [updateFilter],
  );

  const addHostWhitelist = useCallback(
    (host: string) => {
      if (!host.trim()) return;
      updateFilter((prev) => ({
        ...prev,
        host: {
          whitelist: [...prev.host.whitelist, host.trim()],
        },
      }));
    },
    [updateFilter],
  );

  const removeHostWhitelist = useCallback(
    (host: string) => {
      updateFilter((prev) => ({
        ...prev,
        host: {
          whitelist: prev.host.whitelist.filter((h) => h !== host),
        },
      }));
    },
    [updateFilter],
  );

  return {
    filter,
    searchTerm,
    setSearchTerm,
    updateFilter,
    resetFilter,
    toggleMethod,
    toggleStatus,
    toggleType,
    addHostWhitelist,
    removeHostWhitelist,
  };
}

export default useRequestFilter;