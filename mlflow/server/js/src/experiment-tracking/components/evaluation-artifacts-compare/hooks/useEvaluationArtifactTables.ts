import { useMemo } from 'react';
import type { RunRowType } from '../../experiment-page/utils/experimentPage.row-types';
import { extractEvaluationTablesFromRuns } from '../../experiment-page/utils/experimentPage.compare-utils';

/**
 * Consumes an array of experiment run entities and extracts names of
 * all table artifacts defined by their tags.
 *
 * This hook uses defensive parsing logic that gracefully handles malformed
 * logged artifacts data without throwing errors.
 */
export const useEvaluationArtifactTables = (comparedRunRows: RunRowType[]) =>
  useMemo(() => extractEvaluationTablesFromRuns(comparedRunRows), [comparedRunRows]);
