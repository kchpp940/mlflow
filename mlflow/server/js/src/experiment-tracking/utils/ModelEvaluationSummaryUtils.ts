import { isNil } from 'lodash';
import type { KeyValueEntity, MetricEntity } from '../types';
import {
  MetricComparisonType,
  type MetricComparison,
  type ParamComparison,
  type EvaluationTableSummary,
  type EvaluationTableMetricSummary,
  type ModelEvaluationSummary,
  type ModelEvaluationSummaryConfig,
  type EvaluationArtifactTable,
} from '../types';

const DEFAULT_METRIC_COMPARISON_TYPES: Record<string, MetricComparisonType> = {
  accuracy: MetricComparisonType.HIGHER_IS_BETTER,
  precision: MetricComparisonType.HIGHER_IS_BETTER,
  recall: MetricComparisonType.HIGHER_IS_BETTER,
  f1: MetricComparisonType.HIGHER_IS_BETTER,
  'f1_score': MetricComparisonType.HIGHER_IS_BETTER,
  auc: MetricComparisonType.HIGHER_IS_BETTER,
  'roc_auc': MetricComparisonType.HIGHER_IS_BETTER,
  r2: MetricComparisonType.HIGHER_IS_BETTER,
  'r2_score': MetricComparisonType.HIGHER_IS_BETTER,
  loss: MetricComparisonType.LOWER_IS_BETTER,
  'train_loss': MetricComparisonType.LOWER_IS_BETTER,
  'val_loss': MetricComparisonType.LOWER_IS_BETTER,
  'test_loss': MetricComparisonType.LOWER_IS_BETTER,
  error: MetricComparisonType.LOWER_IS_BETTER,
  'mean_squared_error': MetricComparisonType.LOWER_IS_BETTER,
  mse: MetricComparisonType.LOWER_IS_BETTER,
  'mean_absolute_error': MetricComparisonType.LOWER_IS_BETTER,
  mae: MetricComparisonType.LOWER_IS_BETTER,
  'root_mean_squared_error': MetricComparisonType.LOWER_IS_BETTER,
  rmse: MetricComparisonType.LOWER_IS_BETTER,
  latency: MetricComparisonType.LOWER_IS_BETTER,
  'total_tokens': MetricComparisonType.LOWER_IS_BETTER,
  'input_tokens': MetricComparisonType.LOWER_IS_BETTER,
  'output_tokens': MetricComparisonType.LOWER_IS_BETTER,
  duration: MetricComparisonType.LOWER_IS_BETTER,
  cost: MetricComparisonType.LOWER_IS_BETTER,
};

export const getMetricComparisonType = (
  metricKey: string,
  customTypes?: Record<string, MetricComparisonType>,
): MetricComparisonType => {
  const keyLower = metricKey.toLowerCase();
  if (customTypes?.[metricKey]) {
    return customTypes[metricKey];
  }
  if (customTypes?.[keyLower]) {
    return customTypes[keyLower];
  }
  for (const [pattern, type] of Object.entries(DEFAULT_METRIC_COMPARISON_TYPES)) {
    if (keyLower.includes(pattern)) {
      return type;
    }
  }
  return MetricComparisonType.NEUTRAL;
};

export const createMetricComparisons = (
  runUuids: string[],
  metricsByRunUuid: Record<string, Record<string, MetricEntity>>,
  config?: ModelEvaluationSummaryConfig,
): MetricComparison[] => {
  const allMetricKeys = new Set<string>();
  runUuids.forEach((runUuid) => {
    const metrics = metricsByRunUuid[runUuid];
    if (metrics) {
      Object.keys(metrics).forEach((key) => allMetricKeys.add(key));
    }
  });

  const metricKeys = Array.from(allMetricKeys);
  const maxMetrics = config?.maxMetricsToShow ?? 20;

  return metricKeys.slice(0, maxMetrics).map((key) => {
    const valuesByRunUuid: Record<string, number | null> = {};
    runUuids.forEach((runUuid) => {
      const metric = metricsByRunUuid[runUuid]?.[key];
      valuesByRunUuid[runUuid] = metric?.value ?? null;
    });

    const comparisonType = getMetricComparisonType(key, config?.metricComparisonTypes);
    const validValues = Object.values(valuesByRunUuid).filter(
      (v): v is number => !isNil(v) && typeof v === 'number',
    );

    let bestRunUuid: string | undefined;
    if (validValues.length > 0) {
      if (comparisonType === MetricComparisonType.HIGHER_IS_BETTER) {
        const maxValue = Math.max(...validValues);
        bestRunUuid = Object.entries(valuesByRunUuid).find(
          ([, value]) => value === maxValue,
        )?.[0];
      } else if (comparisonType === MetricComparisonType.LOWER_IS_BETTER) {
        const minValue = Math.min(...validValues);
        bestRunUuid = Object.entries(valuesByRunUuid).find(
          ([, value]) => value === minValue,
        )?.[0];
      }
    }

    const delta = bestRunUuid
      ? Object.entries(valuesByRunUuid)
          .filter(([runUuid]) => runUuid !== bestRunUuid && !isNil(valuesByRunUuid[runUuid]))
          .map(([runUuid, value]) => {
            const bestValue = valuesByRunUuid[bestRunUuid!];
            const deltaValue = (value as number) - (bestValue as number);
            const percentage =
              bestValue !== 0 ? (deltaValue / Math.abs(bestValue)) * 100 : 0;
            return {
              runUuid,
              value: deltaValue,
              percentage,
            };
          })
      : [];

    return {
      key,
      valuesByRunUuid,
      bestRunUuid,
      comparisonType,
      delta,
    };
  });
};

export const createParamComparisons = (
  runUuids: string[],
  paramsByRunUuid: Record<string, Record<string, KeyValueEntity>>,
  config?: ModelEvaluationSummaryConfig,
): ParamComparison[] => {
  const allParamKeys = new Set<string>();
  runUuids.forEach((runUuid) => {
    const params = paramsByRunUuid[runUuid];
    if (params) {
      Object.keys(params).forEach((key) => allParamKeys.add(key));
    }
  });

  const paramKeys = Array.from(allParamKeys);
  const maxParams = config?.maxParamsToShow ?? 30;

  return paramKeys.slice(0, maxParams).map((key) => {
    const valuesByRunUuid: Record<string, string | null> = {};
    runUuids.forEach((runUuid) => {
      const param = paramsByRunUuid[runUuid]?.[key];
      valuesByRunUuid[runUuid] = param?.value ?? null;
    });

    const uniqueValues = new Set(Object.values(valuesByRunUuid).filter((v) => !isNil(v)));
    const hasDifferences = uniqueValues.size > 1;

    return {
      key,
      valuesByRunUuid,
      hasDifferences,
    };
  });
};

export const summarizeEvaluationTable = (
  tablePath: string,
  tableData: EvaluationArtifactTable,
): EvaluationTableSummary => {
  const entries = tableData.entries;
  const rowCount = entries.length;
  const columnCount = tableData.columns.length;

  const numericColumns: string[] = [];
  const columnStats: Record<string, { values: number[]; count: number }> = {};

  tableData.columns.forEach((col) => {
    const values: number[] = [];
    let count = 0;

    entries.forEach((entry) => {
      const value = entry[col];
      if (typeof value === 'number' && !isNaN(value)) {
        values.push(value);
        count++;
      } else if (typeof value === 'string') {
        const parsed = parseFloat(value);
        if (!isNaN(parsed)) {
          values.push(parsed);
          count++;
        }
      }
    });

    if (count > 0) {
      numericColumns.push(col);
      columnStats[col] = { values, count };
    }
  });

  const metricSummaries: EvaluationTableMetricSummary[] = numericColumns.map((col) => {
    const stats = columnStats[col];
    const values = stats.values;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);

    const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
    const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
    const std = Math.sqrt(avgSquaredDiff);

    return {
      columnName: col,
      valuesByRunUuid: {
        // This will be populated later when combining across runs
      },
    };
  });

  return {
    tablePath,
    rowCount,
    columnCount,
    numericColumns,
    metricSummaries,
  };
};

export const combineEvaluationTableSummaries = (
  runUuids: string[],
  tablesByRun: Record<string, EvaluationTableSummary[]>,
): Record<string, EvaluationTableSummary[]> => {
  const allTablePaths = new Set<string>();
  Object.values(tablesByRun).forEach((tables) => {
    tables.forEach((table) => allTablePaths.add(table.tablePath));
  });

  const result: Record<string, EvaluationTableSummary[]> = {};

  allTablePaths.forEach((tablePath) => {
    result[tablePath] = runUuids.map((runUuid) => {
      const table = tablesByRun[runUuid]?.find((t) => t.tablePath === tablePath);
      if (table) {
        return table;
      }
      return {
        tablePath,
        rowCount: 0,
        columnCount: 0,
        numericColumns: [],
        metricSummaries: [],
      };
    });
  });

  return result;
};

export const findCommonMetrics = (
  runUuids: string[],
  metricsByRunUuid: Record<string, Record<string, MetricEntity>>,
): string[] => {
  if (runUuids.length === 0) return [];

  const firstRunMetrics = new Set(Object.keys(metricsByRunUuid[runUuids[0]] || {}));

  return runUuids
    .slice(1)
    .reduce((common, runUuid) => {
      const runMetrics = new Set(Object.keys(metricsByRunUuid[runUuid] || {}));
      return new Set([...common].filter((m) => runMetrics.has(m)));
    }, firstRunMetrics)
    .size === firstRunMetrics.size
    ? []
    : Array.from(firstRunMetrics).filter((m) =>
        runUuids.every((runUuid) => metricsByRunUuid[runUuid]?.[m]),
      );
};

export const findDifferingParams = (
  paramComparisons: ParamComparison[],
): string[] => {
  return paramComparisons.filter((p) => p.hasDifferences).map((p) => p.key);
};

export const createEmptySummary = (runUuids: string[]): ModelEvaluationSummary => ({
  runUuids,
  metricComparisons: [],
  paramComparisons: [],
  evaluationTableSummaries: {},
  commonMetrics: [],
  differingParams: [],
  isLoading: false,
});

export const formatMetricValue = (value: number | null | undefined): string => {
  if (isNil(value)) return '-';
  if (Math.abs(value) < 0.0001 && value !== 0) {
    return value.toExponential(3);
  }
  if (Math.abs(value) >= 1000000) {
    return value.toExponential(3);
  }
  if (Number.isInteger(value)) {
    return value.toString();
  }
  return value.toFixed(4);
};

export const formatDeltaValue = (
  delta: number,
  percentage: number,
  comparisonType: MetricComparisonType,
): { text: string; isPositive: boolean } => {
  const sign = delta >= 0 ? '+' : '';
  const deltaText = `${sign}${formatMetricValue(delta)}`;
  const percentageText = `${sign}${percentage.toFixed(2)}%`;

  let isPositive = false;
  if (comparisonType === MetricComparisonType.HIGHER_IS_BETTER) {
    isPositive = delta > 0;
  } else if (comparisonType === MetricComparisonType.LOWER_IS_BETTER) {
    isPositive = delta < 0;
  }

  return {
    text: `${deltaText} (${percentageText})`,
    isPositive,
  };
};
