import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { KeyValueEntity, MetricEntity } from '../../../types';
import {
  type ModelEvaluationSummary,
  type ModelEvaluationSummaryConfig,
  type RunRowType,
  type EvaluationArtifactTable,
} from '../../../types';
import {
  createMetricComparisons,
  createParamComparisons,
  summarizeEvaluationTable,
  combineEvaluationTableSummaries,
  findCommonMetrics,
  findDifferingParams,
  createEmptySummary,
} from '../../../utils/ModelEvaluationSummaryUtils';
import { getEvaluationTableArtifact } from '../../../actions';
import { extractLoggedTablesFromRunTags } from '../../../utils/ArtifactUtils';
import type { ReduxState, ThunkDispatch } from '../../../../redux-types';
import { EvaluationTableParseError } from '../../../sdk/EvaluationArtifactService';
import Utils from '../../../../common/utils/Utils';

export interface UseModelEvaluationSummaryOptions {
  comparedRuns: RunRowType[];
  config?: ModelEvaluationSummaryConfig;
  enabled?: boolean;
}

export interface UseModelEvaluationSummaryResult {
  summary: ModelEvaluationSummary;
  fetchEvaluationTables: () => Promise<void>;
  isLoading: boolean;
  error?: string;
}

export const useModelEvaluationSummary = ({
  comparedRuns,
  config,
  enabled = true,
}: UseModelEvaluationSummaryOptions): UseModelEvaluationSummaryResult => {
  const dispatch = useDispatch<ThunkDispatch>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [loadedTables, setLoadedTables] = useState<
    Record<string, Record<string, EvaluationArtifactTable>>
  >({});

  const { latestMetricsByRunUuid, paramsByRunUuid, evaluationArtifactsByRunUuid } = useSelector(
    ({ entities, evaluationData }: ReduxState) => ({
      latestMetricsByRunUuid: entities.latestMetricsByRunUuid,
      paramsByRunUuid: entities.paramsByRunUuid,
      evaluationArtifactsByRunUuid: evaluationData.evaluationArtifactsByRunUuid,
    }),
  );

  const visibleRuns = useMemo(
    () => comparedRuns.filter(({ hidden }) => !hidden),
    [comparedRuns],
  );

  const runUuids = useMemo(() => visibleRuns.map(({ runUuid }) => runUuid), [visibleRuns]);

  const tablesToFetch = useMemo(() => {
    const result: Record<string, string[]> = {};
    visibleRuns.forEach((run) => {
      const tables = run.tags ? extractLoggedTablesFromRunTags(run.tags) : [];
      const unloadedTables = tables.filter(
        (table) => !loadedTables[run.runUuid]?.[table],
      );
      if (unloadedTables.length > 0) {
        result[run.runUuid] = unloadedTables;
      }
    });
    return result;
  }, [visibleRuns, loadedTables]);

  const fetchEvaluationTables = useCallback(async () => {
    if (!enabled || Object.keys(tablesToFetch).length === 0) {
      return;
    }

    setIsLoading(true);
    setError(undefined);

    try {
      const newLoadedTables: Record<string, Record<string, EvaluationArtifactTable>> = {
        ...loadedTables,
      };

      for (const [runUuid, tables] of Object.entries(tablesToFetch)) {
        for (const table of tables) {
          try {
            const tableData = await dispatch(getEvaluationTableArtifact(runUuid, table, false));
            if (tableData) {
              if (!newLoadedTables[runUuid]) {
                newLoadedTables[runUuid] = {};
              }
              newLoadedTables[runUuid][table] = tableData;
            }
          } catch (e) {
            if (e instanceof EvaluationTableParseError) {
              Utils.displayGlobalErrorNotification(e.message);
            } else {
              Utils.logErrorAndNotifyUser(
                e instanceof Error ? e.message : String(e),
              );
            }
          }
        }
      }

      setLoadedTables(newLoadedTables);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsLoading(false);
    }
  }, [enabled, tablesToFetch, loadedTables, dispatch]);

  useEffect(() => {
    if (enabled && Object.keys(tablesToFetch).length > 0) {
      fetchEvaluationTables();
    }
  }, [enabled, tablesToFetch, fetchEvaluationTables]);

  const summary = useMemo((): ModelEvaluationSummary => {
    if (!enabled || runUuids.length === 0) {
      return createEmptySummary(runUuids);
    }

    const metricsByRunUuid: Record<string, Record<string, MetricEntity>> = {};
    const paramsByRunUuidForSummary: Record<string, Record<string, KeyValueEntity>> = {};

    runUuids.forEach((runUuid) => {
      metricsByRunUuid[runUuid] = latestMetricsByRunUuid[runUuid] || {};
      paramsByRunUuidForSummary[runUuid] = paramsByRunUuid[runUuid] || {};
    });

    const metricComparisons = createMetricComparisons(
      runUuids,
      metricsByRunUuid,
      config,
    );

    const paramComparisons = createParamComparisons(
      runUuids,
      paramsByRunUuidForSummary,
      config,
    );

    const tablesByRun: Record<string, ReturnType<typeof summarizeEvaluationTable>[]> = {};
    runUuids.forEach((runUuid) => {
      const runTables = loadedTables[runUuid];
      if (runTables) {
        tablesByRun[runUuid] = Object.entries(runTables).map(([path, table]) =>
          summarizeEvaluationTable(path, table),
        );
      }
    });

    const evaluationTableSummaries = combineEvaluationTableSummaries(runUuids, tablesByRun);

    const commonMetrics = findCommonMetrics(runUuids, metricsByRunUuid);
    const differingParams = findDifferingParams(paramComparisons);

    return {
      runUuids,
      metricComparisons,
      paramComparisons,
      evaluationTableSummaries,
      commonMetrics,
      differingParams,
      isLoading,
      error,
    };
  }, [
    enabled,
    runUuids,
    latestMetricsByRunUuid,
    paramsByRunUuid,
    loadedTables,
    config,
    isLoading,
    error,
  ]);

  return {
    summary,
    fetchEvaluationTables,
    isLoading,
    error,
  };
};
