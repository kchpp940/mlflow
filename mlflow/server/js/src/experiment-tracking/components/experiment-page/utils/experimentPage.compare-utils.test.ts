import { describe, it, expect } from '@jest/globals';
import {
  COMPARE_MODES,
  isCompareMode,
  isTableMode,
  isChartMode,
  isArtifactMode,
  isComparingRuns,
  shouldShowChartsCompare,
  shouldShowArtifactCompare,
  extractLoggedTablesFromRunTags,
  extractLoggedTablesFromRunTagsSafe,
  extractEvaluationTablesFromRuns,
  type ParsedLoggedArtifactsResult,
} from './experimentPage.compare-utils';
import { MLFLOW_LOGGED_ARTIFACTS_TAG } from '../../../constants';

describe('experimentPage.compare-utils', () => {
  describe('compareRunsMode type guards', () => {
    it('isCompareMode should correctly identify valid modes', () => {
      expect(isCompareMode('TABLE')).toBe(true);
      expect(isCompareMode('CHART')).toBe(true);
      expect(isCompareMode('ARTIFACT')).toBe(true);
      expect(isCompareMode('TRACES')).toBe(true);
      expect(isCompareMode('MODELS')).toBe(true);
      expect(isCompareMode('EVAL_RESULTS')).toBe(true);
      expect(isCompareMode('DATASETS')).toBe(true);
      expect(isCompareMode('LABELING_SESSIONS')).toBe(true);
    });

    it('isCompareMode should reject invalid modes', () => {
      expect(isCompareMode('INVALID')).toBe(false);
      expect(isCompareMode(undefined)).toBe(false);
      expect(isCompareMode(null)).toBe(false);
      expect(isCompareMode(123)).toBe(false);
    });

    it('isTableMode should correctly identify TABLE mode', () => {
      expect(isTableMode('TABLE')).toBe(true);
      expect(isTableMode('CHART')).toBe(false);
      expect(isTableMode('ARTIFACT')).toBe(false);
    });

    it('isChartMode should correctly identify CHART mode', () => {
      expect(isChartMode('CHART')).toBe(true);
      expect(isChartMode('TABLE')).toBe(false);
      expect(isChartMode('ARTIFACT')).toBe(false);
    });

    it('isArtifactMode should correctly identify ARTIFACT mode', () => {
      expect(isArtifactMode('ARTIFACT')).toBe(true);
      expect(isArtifactMode('TABLE')).toBe(false);
      expect(isArtifactMode('CHART')).toBe(false);
    });

    it('isComparingRuns should return false only for TABLE mode', () => {
      expect(isComparingRuns('TABLE')).toBe(false);
      expect(isComparingRuns('CHART')).toBe(true);
      expect(isComparingRuns('ARTIFACT')).toBe(true);
      expect(isComparingRuns('TRACES')).toBe(true);
    });

    it('shouldShowChartsCompare should only be true for CHART mode', () => {
      expect(shouldShowChartsCompare('CHART')).toBe(true);
      expect(shouldShowChartsCompare('TABLE')).toBe(false);
      expect(shouldShowChartsCompare('ARTIFACT')).toBe(false);
    });

    it('shouldShowArtifactCompare should only be true for ARTIFACT mode', () => {
      expect(shouldShowArtifactCompare('ARTIFACT')).toBe(true);
      expect(shouldShowArtifactCompare('TABLE')).toBe(false);
      expect(shouldShowArtifactCompare('CHART')).toBe(false);
    });

    it('COMPARE_MODES should contain all valid modes', () => {
      expect(COMPARE_MODES.TABLE).toBe('TABLE');
      expect(COMPARE_MODES.CHART).toBe('CHART');
      expect(COMPARE_MODES.ARTIFACT).toBe('ARTIFACT');
      expect(COMPARE_MODES.TRACES).toBe('TRACES');
      expect(COMPARE_MODES.MODELS).toBe('MODELS');
      expect(COMPARE_MODES.EVAL_RESULTS).toBe('EVAL_RESULTS');
      expect(COMPARE_MODES.DATASETS).toBe('DATASETS');
      expect(COMPARE_MODES.LABELING_SESSIONS).toBe('LABELING_SESSIONS');
    });
  });

  describe('extractLoggedTablesFromRunTags', () => {
    const createTag = (value: string) => ({
      [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
        key: MLFLOW_LOGGED_ARTIFACTS_TAG,
        value,
      },
    });

    it('should extract table artifacts from valid JSON', () => {
      const tags = createTag(
        JSON.stringify([
          { type: 'table', path: '/table1.json' },
          { type: 'table', path: '/table2.json' },
          { type: 'image', path: '/image.png' },
        ]),
      );

      const result: ParsedLoggedArtifactsResult = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual(['/table1.json', '/table2.json']);
      expect(result.parseError).toBeNull();
      expect(result.hasMalformedData).toBe(false);
    });

    it('should return empty result when no tags provided', () => {
      const result = extractLoggedTablesFromRunTags({});

      expect(result.tables).toEqual([]);
      expect(result.parseError).toBeNull();
      expect(result.hasMalformedData).toBe(false);
    });

    it('should gracefully handle malformed JSON', () => {
      const tags = createTag('[[invalid{{{');

      const result = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual([]);
      expect(result.parseError).toBeInstanceOf(SyntaxError);
      expect(result.hasMalformedData).toBe(true);
    });

    it('should gracefully handle non-array JSON', () => {
      const tags = createTag('{"not":"anArray"}');

      const result = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual([]);
      expect(result.parseError).toBeNull();
      expect(result.hasMalformedData).toBe(true);
    });

    it('should gracefully handle invalid artifact entries', () => {
      const tags = createTag(
        JSON.stringify([
          { type: 'table', path: '/valid.json' },
          { type: 'table' },
          { path: '/noType.json' },
          'notAnObject',
        ]),
      );

      const result = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual(['/valid.json']);
      expect(result.hasMalformedData).toBe(false);
    });

    it('should deduplicate tables', () => {
      const tags = createTag(
        JSON.stringify([
          { type: 'table', path: '/table.json' },
          { type: 'table', path: '/table.json' },
        ]),
      );

      const result = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual(['/table.json']);
    });

    it('should handle empty array', () => {
      const tags = createTag('[]');

      const result = extractLoggedTablesFromRunTags(tags);

      expect(result.tables).toEqual([]);
      expect(result.hasMalformedData).toBe(false);
    });
  });

  describe('extractLoggedTablesFromRunTagsSafe', () => {
    const createTag = (value: string) => ({
      [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
        key: MLFLOW_LOGGED_ARTIFACTS_TAG,
        value,
      },
    });

    it('should return tables for valid input', () => {
      const tags = createTag(
        JSON.stringify([{ type: 'table', path: '/table.json' }]),
      );

      const result = extractLoggedTablesFromRunTagsSafe(tags);

      expect(result).toEqual(['/table.json']);
    });

    it('should return empty array for malformed input without throwing', () => {
      const tags = createTag('[[malformed{{{');

      const result = extractLoggedTablesFromRunTagsSafe(tags);

      expect(result).toEqual([]);
    });

    it('should not throw when given invalid input', () => {
      const tags = createTag('invalid json');

      expect(() => extractLoggedTablesFromRunTagsSafe(tags)).not.toThrow();
    });
  });

  describe('extractEvaluationTablesFromRuns', () => {
    const createRunWithTables = (runUuid: string, tablePaths: string[]) => {
      const artifacts = tablePaths.map((path) => ({ type: 'table', path }));
      return {
        runUuid,
        tags: {
          [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
            key: MLFLOW_LOGGED_ARTIFACTS_TAG,
            value: JSON.stringify(artifacts),
          },
        },
      };
    };

    it('should extract tables from multiple runs', () => {
      const runs = [
        createRunWithTables('run1', ['/table_a.json', '/table_b.json']),
        createRunWithTables('run2', ['/table_b.json', '/table_c.json']),
      ];

      const result = extractEvaluationTablesFromRuns(runs);

      expect(result.tables).toEqual(
        expect.arrayContaining(['/table_a.json', '/table_b.json', '/table_c.json']),
      );
      expect(result.tablesByRun).toEqual({
        run1: ['/table_a.json', '/table_b.json'],
        run2: ['/table_b.json', '/table_c.json'],
      });
      expect(result.tablesIntersection).toEqual(['/table_b.json']);
      expect(result.noEvalTablesLogged).toBe(false);
    });

    it('should handle runs with no tables', () => {
      const runs = [
        createRunWithTables('run1', ['/table.json']),
        { runUuid: 'run2', tags: {} },
        { runUuid: 'run3' },
      ];

      const result = extractEvaluationTablesFromRuns(runs);

      expect(result.tables).toEqual(['/table.json']);
      expect(result.tablesByRun).toEqual({
        run1: ['/table.json'],
      });
    });

    it('should handle runs with malformed artifact data gracefully', () => {
      const runs = [
        createRunWithTables('run1', ['/table.json']),
        {
          runUuid: 'run2',
          tags: {
            [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
              key: MLFLOW_LOGGED_ARTIFACTS_TAG,
              value: '[[malformed{{{',
            },
          },
        },
      ];

      const result = extractEvaluationTablesFromRuns(runs);

      expect(result.tables).toEqual(['/table.json']);
      expect(result.tablesByRun).toEqual({
        run1: ['/table.json'],
      });
    });

    it('should correctly identify noEvalTablesLogged', () => {
      const runsWithNoTables = [
        { runUuid: 'run1', tags: {} },
        { runUuid: 'run2', tags: {} },
      ];

      const result1 = extractEvaluationTablesFromRuns(runsWithNoTables);
      expect(result1.noEvalTablesLogged).toBe(true);

      const runsWithTables = [createRunWithTables('run1', ['/table.json'])];
      const result2 = extractEvaluationTablesFromRuns(runsWithTables);
      expect(result2.noEvalTablesLogged).toBe(false);
    });

    it('should correctly compute tablesIntersection', () => {
      const runs = [
        createRunWithTables('run1', ['/table_a.json', '/table_b.json', '/table_c.json']),
        createRunWithTables('run2', ['/table_b.json', '/table_c.json', '/table_d.json']),
        createRunWithTables('run3', ['/table_b.json', '/table_c.json']),
      ];

      const result = extractEvaluationTablesFromRuns(runs);

      expect(result.tablesIntersection).toEqual(['/table_b.json', '/table_c.json']);
    });

    it('should return empty intersection when no common tables', () => {
      const runs = [
        createRunWithTables('run1', ['/table_a.json']),
        createRunWithTables('run2', ['/table_b.json']),
      ];

      const result = extractEvaluationTablesFromRuns(runs);

      expect(result.tablesIntersection).toEqual([]);
    });

    it('should not throw when given invalid runs', () => {
      const invalidRuns = [
        null as any,
        undefined as any,
        { runUuid: 'run1' },
      ];

      expect(() => extractEvaluationTablesFromRuns(invalidRuns)).not.toThrow();
    });
  });
});
