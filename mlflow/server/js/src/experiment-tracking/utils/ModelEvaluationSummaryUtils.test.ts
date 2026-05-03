import { describe, it, expect } from '@jest/globals';
import {
  getMetricComparisonType,
  createMetricComparisons,
  createParamComparisons,
  createEmptySummary,
  findCommonMetrics,
  findDifferingParams,
  formatMetricValue,
  formatDeltaValue,
  combineEvaluationTableSummaries,
  summarizeEvaluationTable,
} from './ModelEvaluationSummaryUtils';
import { MetricComparisonType } from '../types';

describe('ModelEvaluationSummaryUtils', () => {
  describe('getMetricComparisonType', () => {
    it('should return HIGHER_IS_BETTER for accuracy metrics', () => {
      expect(getMetricComparisonType('accuracy')).toBe(MetricComparisonType.HIGHER_IS_BETTER);
      expect(getMetricComparisonType('accuracy_top_5')).toBe(MetricComparisonType.HIGHER_IS_BETTER);
    });

    it('should return LOWER_IS_BETTER for loss metrics', () => {
      expect(getMetricComparisonType('loss')).toBe(MetricComparisonType.LOWER_IS_BETTER);
      expect(getMetricComparisonType('train_loss')).toBe(MetricComparisonType.LOWER_IS_BETTER);
      expect(getMetricComparisonType('val_loss')).toBe(MetricComparisonType.LOWER_IS_BETTER);
    });

    it('should return LOWER_IS_BETTER for error metrics', () => {
      expect(getMetricComparisonType('mean_squared_error')).toBe(MetricComparisonType.LOWER_IS_BETTER);
      expect(getMetricComparisonType('rmse')).toBe(MetricComparisonType.LOWER_IS_BETTER);
    });

    it('should return NEUTRAL for unknown metrics', () => {
      expect(getMetricComparisonType('unknown_metric')).toBe(MetricComparisonType.NEUTRAL);
    });

    it('should respect custom metric types', () => {
      const customTypes = { custom_metric: MetricComparisonType.HIGHER_IS_BETTER };
      expect(getMetricComparisonType('custom_metric', customTypes)).toBe(MetricComparisonType.HIGHER_IS_BETTER);
    });
  });

  describe('createMetricComparisons', () => {
    const runUuids = ['run_1', 'run_2', 'run_3'];

    it('should create metric comparisons with best run identified', () => {
      const metricsByRunUuid = {
        run_1: { accuracy: { value: 0.85 } },
        run_2: { accuracy: { value: 0.92 } },
        run_3: { accuracy: { value: 0.78 } },
      } as any;

      const comparisons = createMetricComparisons(runUuids, metricsByRunUuid);

      expect(comparisons).toHaveLength(1);
      expect(comparisons[0].key).toBe('accuracy');
      expect(comparisons[0].bestRunUuid).toBe('run_2');
      expect(comparisons[0].comparisonType).toBe(MetricComparisonType.HIGHER_IS_BETTER);
    });

    it('should calculate delta values correctly', () => {
      const metricsByRunUuid = {
        run_1: { loss: { value: 0.5 } },
        run_2: { loss: { value: 0.3 } },
        run_3: { loss: { value: 0.4 } },
      } as any;

      const comparisons = createMetricComparisons(runUuids, metricsByRunUuid);

      expect(comparisons[0].bestRunUuid).toBe('run_2');
      expect(comparisons[0].delta).toHaveLength(2);

      const run1Delta = comparisons[0].delta.find((d) => d.runUuid === 'run_1');
      const run3Delta = comparisons[0].delta.find((d) => d.runUuid === 'run_3');

      expect(run1Delta?.value).toBe(0.2);
      expect(run3Delta?.value).toBe(0.1);
    });

    it('should handle missing metrics gracefully', () => {
      const metricsByRunUuid = {
        run_1: { accuracy: { value: 0.85 } },
        run_2: {},
        run_3: { accuracy: { value: 0.78 } },
      } as any;

      const comparisons = createMetricComparisons(runUuids, metricsByRunUuid);

      expect(comparisons[0].valuesByRunUuid.run_2).toBeNull();
    });
  });

  describe('createParamComparisons', () => {
    const runUuids = ['run_1', 'run_2', 'run_3'];

    it('should identify differing parameters', () => {
      const paramsByRunUuid = {
        run_1: { learning_rate: { value: '0.001' }, batch_size: { value: '32' } },
        run_2: { learning_rate: { value: '0.001' }, batch_size: { value: '64' } },
        run_3: { learning_rate: { value: '0.0001' }, batch_size: { value: '32' } },
      } as any;

      const comparisons = createParamComparisons(runUuids, paramsByRunUuid);

      expect(comparisons).toHaveLength(2);

      const lrComparison = comparisons.find((c) => c.key === 'learning_rate');
      const bsComparison = comparisons.find((c) => c.key === 'batch_size');

      expect(lrComparison?.hasDifferences).toBe(true);
      expect(bsComparison?.hasDifferences).toBe(true);
    });

    it('should identify identical parameters', () => {
      const paramsByRunUuid = {
        run_1: { optimizer: { value: 'adam' } },
        run_2: { optimizer: { value: 'adam' } },
        run_3: { optimizer: { value: 'adam' } },
      } as any;

      const comparisons = createParamComparisons(runUuids, paramsByRunUuid);

      expect(comparisons[0].hasDifferences).toBe(false);
    });

    it('should handle missing parameters gracefully', () => {
      const paramsByRunUuid = {
        run_1: { learning_rate: { value: '0.001' } },
        run_2: {},
        run_3: { learning_rate: { value: '0.001' } },
      } as any;

      const comparisons = createParamComparisons(runUuids, paramsByRunUuid);

      expect(comparisons[0].valuesByRunUuid.run_2).toBeNull();
      expect(comparisons[0].hasDifferences).toBe(true);
    });
  });

  describe('createEmptySummary', () => {
    it('should create empty summary with given runUuids', () => {
      const runUuids = ['run_1', 'run_2'];
      const summary = createEmptySummary(runUuids);

      expect(summary.runUuids).toEqual(runUuids);
      expect(summary.metricComparisons).toEqual([]);
      expect(summary.paramComparisons).toEqual([]);
      expect(summary.evaluationTableSummaries).toEqual({});
      expect(summary.commonMetrics).toEqual([]);
      expect(summary.differingParams).toEqual([]);
      expect(summary.isLoading).toBe(false);
    });

    it('should handle empty runUuids array', () => {
      const summary = createEmptySummary([]);
      expect(summary.runUuids).toEqual([]);
    });
  });

  describe('findCommonMetrics', () => {
    const runUuids = ['run_1', 'run_2', 'run_3'];

    it('should find metrics present in all runs', () => {
      const metricsByRunUuid = {
        run_1: { accuracy: {}, loss: {}, f1_score: {} },
        run_2: { accuracy: {}, loss: {} },
        run_3: { accuracy: {}, loss: {}, precision: {} },
      } as any;

      const commonMetrics = findCommonMetrics(runUuids, metricsByRunUuid);

      expect(commonMetrics).toContain('accuracy');
      expect(commonMetrics).toContain('loss');
      expect(commonMetrics).not.toContain('f1_score');
      expect(commonMetrics).not.toContain('precision');
    });

    it('should return empty array when no common metrics', () => {
      const metricsByRunUuid = {
        run_1: { metric_a: {} },
        run_2: { metric_b: {} },
        run_3: { metric_c: {} },
      } as any;

      expect(findCommonMetrics(runUuids, metricsByRunUuid)).toEqual([]);
    });

    it('should handle empty runs array', () => {
      expect(findCommonMetrics([], {})).toEqual([]);
    });
  });

  describe('findDifferingParams', () => {
    it('should filter params with differences', () => {
      const paramComparisons = [
        { key: 'lr', hasDifferences: true },
        { key: 'bs', hasDifferences: false },
        { key: 'optimizer', hasDifferences: true },
      ] as any;

      const differingParams = findDifferingParams(paramComparisons);

      expect(differingParams).toEqual(['lr', 'optimizer']);
    });

    it('should return empty array when no differences', () => {
      const paramComparisons = [
        { key: 'lr', hasDifferences: false },
        { key: 'bs', hasDifferences: false },
      ] as any;

      expect(findDifferingParams(paramComparisons)).toEqual([]);
    });
  });

  describe('formatMetricValue', () => {
    it('should format integers as is', () => {
      expect(formatMetricValue(42)).toBe('42');
    });

    it('should format floats with 4 decimal places', () => {
      expect(formatMetricValue(0.123456)).toBe('0.1235');
    });

    it('should use exponential notation for very small numbers', () => {
      expect(formatMetricValue(0.00001234)).toMatch(/e/);
    });

    it('should use exponential notation for very large numbers', () => {
      expect(formatMetricValue(1000000)).toMatch(/e/);
    });

    it('should return dash for null or undefined', () => {
      expect(formatMetricValue(null)).toBe('-');
      expect(formatMetricValue(undefined)).toBe('-');
    });
  });

  describe('formatDeltaValue', () => {
    it('should format positive delta for HIGHER_IS_BETTER as positive', () => {
      const result = formatDeltaValue(0.1, 10, MetricComparisonType.HIGHER_IS_BETTER);
      expect(result.isPositive).toBe(true);
      expect(result.text).toContain('+');
    });

    it('should format negative delta for LOWER_IS_BETTER as positive', () => {
      const result = formatDeltaValue(-0.1, -10, MetricComparisonType.LOWER_IS_BETTER);
      expect(result.isPositive).toBe(true);
    });

    it('should treat NEUTRAL comparison type as not positive', () => {
      const positiveResult = formatDeltaValue(0.1, 10, MetricComparisonType.NEUTRAL);
      const negativeResult = formatDeltaValue(-0.1, -10, MetricComparisonType.NEUTRAL);

      expect(positiveResult.isPositive).toBe(false);
      expect(negativeResult.isPositive).toBe(false);
    });
  });

  describe('summarizeEvaluationTable', () => {
    it('should summarize evaluation table with numeric columns', () => {
      const tableData = {
        path: 'eval_table.json',
        columns: ['id', 'score', 'loss'],
        entries: [
          { id: '1', score: 0.9, loss: 0.1 },
          { id: '2', score: 0.8, loss: 0.2 },
          { id: '3', score: 0.7, loss: 0.3 },
        ],
      } as any;

      const summary = summarizeEvaluationTable('eval_table.json', tableData);

      expect(summary.tablePath).toBe('eval_table.json');
      expect(summary.rowCount).toBe(3);
      expect(summary.columnCount).toBe(3);
      expect(summary.numericColumns).toContain('score');
      expect(summary.numericColumns).toContain('loss');
    });

    it('should handle empty table', () => {
      const tableData = {
        path: 'empty_table.json',
        columns: ['col1', 'col2'],
        entries: [],
      } as any;

      const summary = summarizeEvaluationTable('empty_table.json', tableData);

      expect(summary.rowCount).toBe(0);
      expect(summary.columnCount).toBe(2);
      expect(summary.numericColumns).toEqual([]);
    });
  });

  describe('combineEvaluationTableSummaries', () => {
    it('should combine summaries across runs', () => {
      const runUuids = ['run_1', 'run_2'];
      const tablesByRun = {
        run_1: [
          { tablePath: 'table1.json', rowCount: 10, columnCount: 5, numericColumns: ['score'], metricSummaries: [] },
        ],
        run_2: [
          { tablePath: 'table1.json', rowCount: 10, columnCount: 5, numericColumns: ['score'], metricSummaries: [] },
          { tablePath: 'table2.json', rowCount: 5, columnCount: 3, numericColumns: [], metricSummaries: [] },
        ],
      } as any;

      const combined = combineEvaluationTableSummaries(runUuids, tablesByRun);

      expect(Object.keys(combined)).toHaveLength(2);
      expect(combined['table1.json']).toHaveLength(2);
      expect(combined['table2.json']).toHaveLength(2);
    });

    it('should create empty summaries for runs missing a table', () => {
      const runUuids = ['run_1', 'run_2'];
      const tablesByRun = {
        run_1: [{ tablePath: 'table1.json', rowCount: 10, columnCount: 5, numericColumns: [], metricSummaries: [] }],
      } as any;

      const combined = combineEvaluationTableSummaries(runUuids, tablesByRun);

      expect(combined['table1.json']).toHaveLength(2);
      expect(combined['table1.json'][1].rowCount).toBe(0);
    });
  });
});
