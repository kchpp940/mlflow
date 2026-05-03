import {
  Accordion,
  Badge,
  Button,
  Empty,
  InfoSmallIcon,
  LegacySkeleton,
  Table,
  Tooltip,
  Typography,
  useDesignSystemTheme,
} from '@databricks/design-system';
import { FormattedMessage, useIntl } from 'react-intl';
import { useCallback, useMemo, useState } from 'react';
import { css } from '@emotion/react';
import type {
  ModelEvaluationSummary,
  MetricComparison,
  ParamComparison,
  MetricComparisonType,
  EvaluationTableSummary,
  RunRowType,
} from '../../types';
import {
  formatMetricValue,
  formatDeltaValue,
} from '../../utils/ModelEvaluationSummaryUtils';
import MetricChartsAccordion from '../MetricChartsAccordion';
import {
  CheckCircleIcon,
  WarningIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from '@databricks/design-system';

const { Title, Text } = Typography;

export interface ModelEvaluationSummaryViewProps {
  summary: ModelEvaluationSummary;
  comparedRuns: RunRowType[];
  isLoading?: boolean;
}

const getRunDisplayName = (runUuid: string, comparedRuns: RunRowType[]): string => {
  const run = comparedRuns.find((r) => r.runUuid === runUuid);
  return run?.runInfo?.runName || runUuid.slice(0, 8);
};

const getComparisonTypeIcon = (
  type: MetricComparisonType,
): { icon: React.ReactNode; label: string } => {
  switch (type) {
    case MetricComparisonType.HIGHER_IS_BETTER:
      return {
        icon: <CheckCircleIcon color="success" />,
        label: 'Higher is better',
      };
    case MetricComparisonType.LOWER_IS_BETTER:
      return {
        icon: <WarningIcon color="warning" />,
        label: 'Lower is better',
      };
    default:
      return {
        icon: <InfoSmallIcon />,
        label: 'Neutral',
      };
  }
};

interface MetricComparisonRowProps {
  comparison: MetricComparison;
  comparedRuns: RunRowType[];
}

const MetricComparisonRow = ({ comparison, comparedRuns }: MetricComparisonRowProps) => {
  const { theme } = useDesignSystemTheme();
  const { key, valuesByRunUuid, bestRunUuid, comparisonType, delta } = comparison;

  const deltaByRunUuid = useMemo(() => {
    if (!delta) return {};
    const map: Record<string, { value: number; percentage: number }> = {};
    delta.forEach((d) => {
      map[d.runUuid] = { value: d.value, percentage: d.percentage };
    });
    return map;
  }, [delta]);

  const columns = useMemo(() => {
    const baseColumns = [
      {
        title: (
          <FormattedMessage
            defaultMessage="Metric"
            description="Model evaluation summary > metric comparison table > metric column header"
          />
        ),
        dataIndex: 'metric',
        key: 'metric',
        width: 200,
        render: (_: any, record: any) => (
          <div css={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
            <Tooltip content={getComparisonTypeIcon(comparisonType).label}>
              {getComparisonTypeIcon(comparisonType).icon}
            </Tooltip>
            <Text strong>{record.metric}</Text>
          </div>
        ),
      },
    ];

    const runColumns = comparedRuns.map((run) => ({
      title: getRunDisplayName(run.runUuid, comparedRuns),
      dataIndex: run.runUuid,
      key: run.runUuid,
      render: (value: number | null, record: any) => {
        const isBest = run.runUuid === bestRunUuid;
        const deltaInfo = deltaByRunUuid[run.runUuid];

        return (
          <div
            css={{
              display: 'flex',
              flexDirection: 'column',
              gap: theme.spacing.xxs,
            }}
          >
            <Text
              strong={isBest}
              css={
                isBest
                  ? {
                      color:
                        comparisonType === MetricComparisonType.HIGHER_IS_BETTER
                          ? theme.colors.textSuccess
                          : comparisonType === MetricComparisonType.LOWER_IS_BETTER
                            ? theme.colors.textSuccess
                            : theme.colors.textPrimary,
                    }
                  : {}
              }
            >
              {formatMetricValue(value)}
              {isBest && (
                <Badge
                  count="Best"
                  css={{ marginLeft: theme.spacing.xs }}
                  color={theme.colors.green500}
                />
              )}
            </Text>
            {deltaInfo && (
              <Text
                type={
                  comparisonType === MetricComparisonType.NEUTRAL
                    ? 'secondary'
                    : formatDeltaValue(deltaInfo.value, deltaInfo.percentage, comparisonType)
                        .isPositive
                      ? 'success'
                      : 'danger'
                }
                size="small"
              >
                {formatDeltaValue(deltaInfo.value, deltaInfo.percentage, comparisonType).text}
              </Text>
            )}
          </div>
        );
      },
    }));

    return [...baseColumns, ...runColumns];
  }, [comparedRuns, bestRunUuid, comparisonType, deltaByRunUuid, theme]);

  const dataSource = useMemo(() => {
    const record: any = {
      key,
      metric: key,
    };
    Object.entries(valuesByRunUuid).forEach(([runUuid, value]) => {
      record[runUuid] = value;
    });
    return [record];
  }, [key, valuesByRunUuid]);

  return (
    <Table
      columns={columns}
      dataSource={dataSource}
      pagination={false}
      size="small"
      css={{
        marginBottom: theme.spacing.xs,
        '& .ant-table-thead > tr > th': {
          backgroundColor: theme.colors.backgroundSecondary,
        },
      }}
    />
  );
};

interface ParamComparisonRowProps {
  comparison: ParamComparison;
  comparedRuns: RunRowType[];
}

const ParamComparisonRow = ({ comparison, comparedRuns }: ParamComparisonRowProps) => {
  const { theme } = useDesignSystemTheme();
  const { key, valuesByRunUuid, hasDifferences } = comparison;

  const columns = useMemo(() => {
    const baseColumns = [
      {
        title: (
          <FormattedMessage
            defaultMessage="Parameter"
            description="Model evaluation summary > param comparison table > parameter column header"
          />
        ),
        dataIndex: 'param',
        key: 'param',
        width: 200,
        render: (_: any, record: any) => (
          <div css={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
            <Text strong={hasDifferences}>{record.param}</Text>
            {hasDifferences && (
              <Badge
                count="Diff"
                css={{ marginLeft: theme.spacing.xs }}
                color={theme.colors.orange500}
              />
            )}
          </div>
        ),
      },
    ];

    const runColumns = comparedRuns.map((run) => ({
      title: getRunDisplayName(run.runUuid, comparedRuns),
      dataIndex: run.runUuid,
      key: run.runUuid,
    }));

    return [...baseColumns, ...runColumns];
  }, [comparedRuns, hasDifferences, theme]);

  const dataSource = useMemo(() => {
    const record: any = {
      key,
      param: key,
    };
    Object.entries(valuesByRunUuid).forEach(([runUuid, value]) => {
      record[runUuid] = value ?? '-';
    });
    return [record];
  }, [key, valuesByRunUuid]);

  return (
    <Table
      columns={columns}
      dataSource={dataSource}
      pagination={false}
      size="small"
      css={{
        marginBottom: theme.spacing.xs,
        '& .ant-table-thead > tr > th': {
          backgroundColor: theme.colors.backgroundSecondary,
        },
      }}
    />
  );
};

interface EvaluationTableSummaryViewProps {
  tablePath: string;
  summaries: EvaluationTableSummary[];
  comparedRuns: RunRowType[];
}

const EvaluationTableSummaryView = ({
  tablePath,
  summaries,
  comparedRuns,
}: EvaluationTableSummaryViewProps) => {
  const { theme } = useDesignSystemTheme();
  const [expanded, setExpanded] = useState(false);

  const columns = useMemo(
    () => [
      {
        title: (
          <FormattedMessage
            defaultMessage="Run"
            description="Model evaluation summary > evaluation table > run column header"
          />
        ),
        dataIndex: 'run',
        key: 'run',
      },
      {
        title: (
          <FormattedMessage
            defaultMessage="Rows"
            description="Model evaluation summary > evaluation table > rows column header"
          />
        ),
        dataIndex: 'rows',
        key: 'rows',
      },
      {
        title: (
          <FormattedMessage
            defaultMessage="Columns"
            description="Model evaluation summary > evaluation table > columns column header"
          />
        ),
        dataIndex: 'columns',
        key: 'columns',
      },
      {
        title: (
          <FormattedMessage
            defaultMessage="Numeric Columns"
            description="Model evaluation summary > evaluation table > numeric columns column header"
          />
        ),
        dataIndex: 'numericColumns',
        key: 'numericColumns',
        render: (cols: string[]) => (
          <Text type="secondary" size="small">
            {cols.length > 0 ? cols.join(', ') : '-'}
          </Text>
        ),
      },
    ],
    [],
  );

  const dataSource = useMemo(() => {
    return summaries.map((summary, index) => ({
      key: index,
      run: getRunDisplayName(comparedRuns[index]?.runUuid || '', comparedRuns),
      rows: summary.rowCount,
      columns: summary.columnCount,
      numericColumns: summary.numericColumns,
    }));
  }, [summaries, comparedRuns]);

  return (
    <div css={{ marginBottom: theme.spacing.sm }}>
      <div
        css={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing.xs,
          padding: theme.spacing.sm,
          backgroundColor: theme.colors.backgroundSecondary,
          borderRadius: theme.general.borderRadiusSm,
          cursor: 'pointer',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
        <Text strong>{tablePath}</Text>
        <Badge
          count={`${summaries.filter((s) => s.rowCount > 0).length}/${summaries.length} runs`}
        />
      </div>
      {expanded && (
        <div css={{ marginTop: theme.spacing.sm, marginLeft: theme.spacing.lg }}>
          <Table
            columns={columns}
            dataSource={dataSource}
            pagination={false}
            size="small"
            css={{
              '& .ant-table-thead > tr > th': {
                backgroundColor: theme.colors.backgroundSecondary,
              },
            }}
          />
        </div>
      )}
    </div>
  );
};

export const ModelEvaluationSummaryView = ({
  summary,
  comparedRuns,
  isLoading = false,
}: ModelEvaluationSummaryViewProps) => {
  const { theme } = useDesignSystemTheme();
  const intl = useIntl();

  const [expandedSections, setExpandedSections] = useState<string[]>(['metrics', 'params']);

  const handleSectionToggle = useCallback((section: string) => {
    setExpandedSections((prev) => {
      if (prev.includes(section)) {
        return prev.filter((s) => s !== section);
      }
      return [...prev, section];
    });
  }, []);

  const {
    metricComparisons,
    paramComparisons,
    evaluationTableSummaries,
    commonMetrics,
    differingParams,
    runUuids,
  } = summary;

  const hasData =
    metricComparisons.length > 0 ||
    paramComparisons.length > 0 ||
    Object.keys(evaluationTableSummaries).length > 0;

  if (isLoading) {
    return (
      <div
        css={{
          padding: theme.spacing.md,
          backgroundColor: theme.colors.backgroundSecondary,
        }}
      >
        <Title level={4}>
          <FormattedMessage
            defaultMessage="Model Evaluation Summary"
            description="Model evaluation summary > loading title"
          />
        </Title>
        <LegacySkeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (!hasData || runUuids.length === 0) {
    return (
      <div
        css={{
          padding: theme.spacing.xl,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <FormattedMessage
              defaultMessage="No evaluation data available for comparison"
              description="Model evaluation summary > empty state message"
            />
          }
        />
      </div>
    );
  }

  return (
    <div
      css={{
        padding: theme.spacing.md,
        backgroundColor: theme.colors.backgroundSecondary,
        height: '100%',
        overflowY: 'auto',
      }}
    >
      <Title level={4}>
        <FormattedMessage
          defaultMessage="Model Evaluation Summary"
          description="Model evaluation summary > title"
        />
      </Title>

      <div
        css={{
          display: 'flex',
          gap: theme.spacing.md,
          marginBottom: theme.spacing.md,
          flexWrap: 'wrap',
        }}
      >
        {commonMetrics.length > 0 && (
          <Badge
            count={`${commonMetrics.length} common metrics`}
            color={theme.colors.blue500}
          />
        )}
        {differingParams.length > 0 && (
          <Badge
            count={`${differingParams.length} differing params`}
            color={theme.colors.orange500}
          />
        )}
        <Badge
          count={`${runUuids.length} runs compared`}
          color={theme.colors.green500}
        />
      </div>

      <MetricChartsAccordion
        activeKey={expandedSections}
        onActiveKeyChange={(keys) => setExpandedSections(Array.isArray(keys) ? keys : [keys])}
      >
        {metricComparisons.length > 0 && (
          <Accordion.Panel
            header={
              <div css={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                <FormattedMessage
                  defaultMessage="Metrics Comparison"
                  description="Model evaluation summary > metrics section header"
                />
                <Badge count={metricComparisons.length} />
              </div>
            }
            key="metrics"
          >
            <div
              css={{
                maxHeight: 400,
                overflowY: 'auto',
                paddingRight: theme.spacing.sm,
              }}
            >
              {metricComparisons.map((comparison) => (
                <MetricComparisonRow
                  key={comparison.key}
                  comparison={comparison}
                  comparedRuns={comparedRuns}
                />
              ))}
            </div>
          </Accordion.Panel>
        )}

        {paramComparisons.length > 0 && (
          <Accordion.Panel
            header={
              <div css={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                <FormattedMessage
                  defaultMessage="Parameters Comparison"
                  description="Model evaluation summary > parameters section header"
                />
                <Badge count={paramComparisons.length} />
                {differingParams.length > 0 && (
                  <Badge
                    count={`${differingParams.length} diff`}
                    color={theme.colors.orange500}
                  />
                )}
              </div>
            }
            key="params"
          >
            <div
              css={{
                maxHeight: 400,
                overflowY: 'auto',
                paddingRight: theme.spacing.sm,
              }}
            >
              {paramComparisons.map((comparison) => (
                <ParamComparisonRow
                  key={comparison.key}
                  comparison={comparison}
                  comparedRuns={comparedRuns}
                />
              ))}
            </div>
          </Accordion.Panel>
        )}

        {Object.keys(evaluationTableSummaries).length > 0 && (
          <Accordion.Panel
            header={
              <div css={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                <FormattedMessage
                  defaultMessage="Evaluation Tables"
                  description="Model evaluation summary > evaluation tables section header"
                />
                <Badge count={Object.keys(evaluationTableSummaries).length} />
              </div>
            }
            key="tables"
          >
            {Object.entries(evaluationTableSummaries).map(([tablePath, summaries]) => (
              <EvaluationTableSummaryView
                key={tablePath}
                tablePath={tablePath}
                summaries={summaries}
                comparedRuns={comparedRuns}
              />
            ))}
          </Accordion.Panel>
        )}
      </MetricChartsAccordion>
    </div>
  );
};

export default ModelEvaluationSummaryView;
