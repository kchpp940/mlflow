import { describe, it, expect } from '@jest/globals';
import {
  shouldShowChartsCompare,
  shouldShowArtifactCompare,
  isArtifactMode,
  isChartMode,
  isTableMode,
  COMPARE_MODES,
} from './experimentPage.compare-utils';
import type { ExperimentViewRunsCompareMode } from '../../../../types';

describe('experimentPage.runCompareModeContract', () => {
  describe('Compare mode rendering guards', () => {
    describe('shouldShowArtifactCompare', () => {
      it('should return true only for ARTIFACT mode', () => {
        expect(shouldShowArtifactCompare('ARTIFACT')).toBe(true);
        expect(shouldShowArtifactCompare('TABLE')).toBe(false);
        expect(shouldShowArtifactCompare('CHART')).toBe(false);
      });

      it('should return false for all non-ARTIFACT modes', () => {
        const nonArtifactModes: ExperimentViewRunsCompareMode[] = [
          'TABLE',
          'CHART',
          'TRACES',
          'MODELS',
          'EVAL_RESULTS',
          'DATASETS',
          'LABELING_SESSIONS',
        ];

        for (const mode of nonArtifactModes) {
          expect(shouldShowArtifactCompare(mode)).toBe(false);
        }
      });
    });

    describe('shouldShowChartsCompare', () => {
      it('should return true only for CHART mode', () => {
        expect(shouldShowChartsCompare('CHART')).toBe(true);
        expect(shouldShowChartsCompare('TABLE')).toBe(false);
        expect(shouldShowChartsCompare('ARTIFACT')).toBe(false);
      });
    });

    describe('Mode type guard functions', () => {
      it('isTableMode should return true only for TABLE mode', () => {
        expect(isTableMode('TABLE')).toBe(true);
        expect(isTableMode('CHART')).toBe(false);
        expect(isTableMode('ARTIFACT')).toBe(false);
      });

      it('isChartMode should return true only for CHART mode', () => {
        expect(isChartMode('CHART')).toBe(true);
        expect(isChartMode('TABLE')).toBe(false);
        expect(isChartMode('ARTIFACT')).toBe(false);
      });

      it('isArtifactMode should return true only for ARTIFACT mode', () => {
        expect(isArtifactMode('ARTIFACT')).toBe(true);
        expect(isArtifactMode('TABLE')).toBe(false);
        expect(isArtifactMode('CHART')).toBe(false);
      });
    });

    describe('COMPARE_MODES constants', () => {
      it('should have correct values for all modes', () => {
        expect(COMPARE_MODES.TABLE).toBe('TABLE');
        expect(COMPARE_MODES.CHART).toBe('CHART');
        expect(COMPARE_MODES.ARTIFACT).toBe('ARTIFACT');
      });
    });
  });

  describe('Artifact request timing contract', () => {
    it('shouldShowArtifactCompare guards prevent EvaluationArtifactCompareView rendering in TABLE mode', () => {
      const mode: ExperimentViewRunsCompareMode = 'TABLE';

      expect(shouldShowArtifactCompare(mode)).toBe(false);

      expect(shouldShowChartsCompare(mode)).toBe(false);

      expect(isTableMode(mode)).toBe(true);
    });

    it('shouldShowArtifactCompare guards prevent EvaluationArtifactCompareView rendering in CHART mode', () => {
      const mode: ExperimentViewRunsCompareMode = 'CHART';

      expect(shouldShowArtifactCompare(mode)).toBe(false);

      expect(shouldShowChartsCompare(mode)).toBe(true);

      expect(isChartMode(mode)).toBe(true);
    });

    it('shouldShowArtifactCompare returns true only when EvaluationArtifactCompareView should be rendered', () => {
      const mode: ExperimentViewRunsCompareMode = 'ARTIFACT';

      expect(shouldShowArtifactCompare(mode)).toBe(true);

      expect(shouldShowChartsCompare(mode)).toBe(false);

      expect(isArtifactMode(mode)).toBe(true);
    });
  });
});
