import type { KeyValueEntity } from '../../../../common/types';
import {
  MLFLOW_LOGGED_ARTIFACTS_TAG,
  RunLoggedArtifactType,
  type ExperimentViewRunsCompareMode,
  type RunLoggedArtifactsDeclaration,
} from '../../../types';

export const COMPARE_MODES = {
  TABLE: 'TABLE' as const,
  CHART: 'CHART' as const,
  ARTIFACT: 'ARTIFACT' as const,
  TRACES: 'TRACES' as const,
  MODELS: 'MODELS' as const,
  EVAL_RESULTS: 'EVAL_RESULTS' as const,
  DATASETS: 'DATASETS' as const,
  LABELING_SESSIONS: 'LABELING_SESSIONS' as const,
} as const;

export type CompareMode = typeof COMPARE_MODES[keyof typeof COMPARE_MODES];

export const isCompareMode = (mode: unknown): mode is ExperimentViewRunsCompareMode => {
  return Object.values(COMPARE_MODES).includes(mode as CompareMode);
};

export const isTableMode = (mode: ExperimentViewRunsCompareMode): boolean => mode === COMPARE_MODES.TABLE;

export const isChartMode = (mode: ExperimentViewRunsCompareMode): boolean => mode === COMPARE_MODES.CHART;

export const isArtifactMode = (mode: ExperimentViewRunsCompareMode): boolean => mode === COMPARE_MODES.ARTIFACT;

export const isComparingRuns = (mode: ExperimentViewRunsCompareMode): boolean => !isTableMode(mode);

export const shouldShowChartsCompare = (mode: ExperimentViewRunsCompareMode): boolean => isChartMode(mode);

export const shouldShowArtifactCompare = (mode: ExperimentViewRunsCompareMode): boolean => isArtifactMode(mode);

export interface LoggedArtifactTable {
  path: string;
  type: 'table';
}

export interface ParsedLoggedArtifactsResult {
  tables: string[];
  parseError: SyntaxError | null;
  hasMalformedData: boolean;
}

const parseJSONSafe = (json: string): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
};

const isValidLoggedArtifactDeclaration = (value: unknown): value is RunLoggedArtifactsDeclaration => {
  if (!Array.isArray(value)) {
    return false;
  }
  return value.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.path === 'string' &&
      (item.type === undefined || typeof item.type === 'string'),
  );
};

const isTableArtifact = (artifact: { type?: string }): boolean => {
  return artifact.type === RunLoggedArtifactType.TABLE;
};

export const extractLoggedTablesFromRunTags = (
  runTags: Record<string, KeyValueEntity>,
): ParsedLoggedArtifactsResult => {
  const rawLoggedArtifactsDeclaration = runTags?.[MLFLOW_LOGGED_ARTIFACTS_TAG]?.value;

  const defaultResult: ParsedLoggedArtifactsResult = {
    tables: [],
    parseError: null,
    hasMalformedData: false,
  };

  if (!rawLoggedArtifactsDeclaration) {
    return defaultResult;
  }

  try {
    const parsedValue = JSON.parse(rawLoggedArtifactsDeclaration);

    if (!isValidLoggedArtifactDeclaration(parsedValue)) {
      return {
        ...defaultResult,
        hasMalformedData: true,
      };
    }

    const tables = parsedValue
      .filter((artifact) => isTableArtifact(artifact))
      .map((artifact) => artifact.path);

    const uniqueTables = Array.from(new Set(tables));

    return {
      tables: uniqueTables,
      parseError: null,
      hasMalformedData: false,
    };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        ...defaultResult,
        parseError: error,
        hasMalformedData: true,
      };
    }
    return {
      ...defaultResult,
      hasMalformedData: true,
    };
  }
};

export const extractLoggedTablesFromRunTagsSafe = (
  runTags: Record<string, KeyValueEntity>,
): string[] => {
  const result = extractLoggedTablesFromRunTags(runTags);
  if (result.hasMalformedData) {
    console.warn(`Malformed ${MLFLOW_LOGGED_ARTIFACTS_TAG} tag detected`);
  }
  return result.tables;
};

export interface EvaluationTablesInfo {
  tables: string[];
  tablesByRun: Record<string, string[]>;
  tablesIntersection: string[];
  noEvalTablesLogged: boolean;
}

export const extractEvaluationTablesFromRuns = (
  comparedRunRows: Array<{ runUuid: string; tags?: Record<string, KeyValueEntity> }>,
): EvaluationTablesInfo => {
  const tablesByRun: Record<string, string[]> = {};

  for (const run of comparedRunRows) {
    if (!run.tags) {
      continue;
    }
    const tablesInRun = extractLoggedTablesFromRunTagsSafe(run.tags);
    if (tablesInRun.length > 0) {
      tablesByRun[run.runUuid] = tablesInRun;
    }
  }

  const allUniqueTables = Array.from(new Set(Object.values(tablesByRun).flat()));

  const tablesIntersection = allUniqueTables.filter((tableName) =>
    comparedRunRows.every(({ runUuid }) => tablesByRun[runUuid]?.includes(tableName)),
  );

  const noEvalTablesLogged = allUniqueTables.length === 0;

  return {
    tables: allUniqueTables,
    tablesByRun,
    tablesIntersection,
    noEvalTablesLogged,
  };
};
