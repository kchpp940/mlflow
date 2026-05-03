import { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { ThunkDispatch } from '../../../../redux-types';
import type { ReduxState } from '../../../../redux-types';
import { getEvaluationTableArtifact } from '../../../actions';
import { EvaluationTableParseError } from '../../../sdk/EvaluationArtifactService';
import Utils from '../../../../common/utils/Utils';
import type { RunRowType } from '../../experiment-page/utils/experimentPage.row-types';
import type { EvaluationTablesInfo } from '../../experiment-page/utils/experimentPage.compare-utils';

export interface ArtifactFetchConfig {
  visibleRuns: RunRowType[];
  selectedTables: string[];
  tablesByRun: EvaluationTablesInfo['tablesByRun'];
}

export const useEvaluationArtifactDataFetch = ({
  visibleRuns,
  selectedTables,
  tablesByRun,
}: ArtifactFetchConfig) => {
  const dispatch = useDispatch<ThunkDispatch>();

  const visibleRunsUuids = useMemo(
    () => visibleRuns.map(({ runUuid }) => runUuid),
    [visibleRuns],
  );

  const { evaluationArtifactsByRunUuid, evaluationPendingDataByRunUuid, evaluationDraftInputValues } = useSelector(
    ({ evaluationData }: ReduxState) => evaluationData,
  );

  const isLoadingArtifacts = useSelector(({ evaluationData, modelGateway }: ReduxState) => {
    const gatewayRoutesLoading = modelGateway.modelGatewayRoutesLoading.loading;
    return (
      gatewayRoutesLoading ||
      visibleRunsUuids.some((uuid) =>
        selectedTables.some((table) => evaluationData.evaluationArtifactsLoadingByRunUuid[uuid]?.[table]),
      )
    );
  });

  const fetchArtifactForRun = useCallback(
    (runUuid: string, table: string) => {
      dispatch(getEvaluationTableArtifact(runUuid, table, false)).catch((e) => {
        if (e instanceof EvaluationTableParseError) {
          Utils.displayGlobalErrorNotification(e.message);
        } else {
          Utils.logErrorAndNotifyUser(e.message || e);
        }
      });
    },
    [dispatch],
  );

  const tablesToFetchForRun = useCallback(
    (run: RunRowType) => {
      return (tablesByRun[run.runUuid] || []).filter((table) => selectedTables.includes(table));
    },
    [tablesByRun, selectedTables],
  );

  useEffect(() => {
    if (!selectedTables.length) {
      return;
    }

    for (const run of visibleRuns) {
      if (!run) {
        continue;
      }
      const tablesToFetch = tablesToFetchForRun(run);
      for (const table of tablesToFetch) {
        fetchArtifactForRun(run.runUuid, table);
      }
    }
  }, [visibleRuns, selectedTables, tablesToFetchForRun, fetchArtifactForRun]);

  return {
    visibleRunsUuids,
    evaluationArtifactsByRunUuid,
    evaluationPendingDataByRunUuid,
    evaluationDraftInputValues,
    isLoadingArtifacts,
  };
};
