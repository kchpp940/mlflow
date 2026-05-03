/**
 * NOTE: this code file was automatically migrated to TypeScript using ts-migrate and
 * may contain multiple `any` type annotations and `@ts-expect-error` directives.
 * If possible, please improve types while making changes to this file. If the type
 * annotations are already looking good, please remove this comment.
 */

import { test, expect, describe } from '@jest/globals';
import { ArtifactNode, extractLoggedTablesFromRunTags } from './ArtifactUtils';
import { MLFLOW_LOGGED_ARTIFACTS_TAG } from '../constants';

const getTestArtifactNode = () => {
  // @ts-expect-error TS(2554): Expected 3 arguments, but got 2.
  const rootNode = new ArtifactNode(true, undefined);
  rootNode.isLoaded = true;
  // @ts-expect-error TS(2554): Expected 3 arguments, but got 2.
  const dir1 = new ArtifactNode(false, { path: 'dir1', is_dir: true });
  // @ts-expect-error TS(2554): Expected 3 arguments, but got 2.
  const file1 = new ArtifactNode(false, { path: 'file1', is_dir: false, file_size: '159' });
  rootNode.children = { dir1, file1 };
  return rootNode;
};

test('deepCopy works properly', () => {
  const rootNode = getTestArtifactNode();
  const copiedNode = rootNode.deepCopy();
  // Checks equality of all members.
  expect(rootNode).toEqual(copiedNode);
  expect(rootNode).not.toBe(copiedNode);
});

describe('extractLoggedTablesFromRunTags', () => {
  const createTag = (value: string) => ({
    [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
      key: MLFLOW_LOGGED_ARTIFACTS_TAG,
      value,
    },
  });

  test('should extract table artifacts from valid JSON', () => {
    const tags = createTag(
      JSON.stringify([
        { type: 'table', path: '/table1.json' },
        { type: 'table', path: '/table2.json' },
        { type: 'image', path: '/image.png' },
      ]),
    );

    const result = extractLoggedTablesFromRunTags(tags);

    expect(result).toEqual(['/table1.json', '/table2.json']);
  });

  test('should return empty array when no tags provided', () => {
    const result = extractLoggedTablesFromRunTags({});
    expect(result).toEqual([]);
  });

  test('should return empty array when tag value is undefined', () => {
    const tags = {
      [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
        key: MLFLOW_LOGGED_ARTIFACTS_TAG,
        value: undefined as any,
      },
    };

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });

  test('should gracefully handle malformed JSON without throwing', () => {
    const tags = createTag('[[invalid{{{');

    expect(() => extractLoggedTablesFromRunTags(tags)).not.toThrow();

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });

  test('should gracefully handle non-array JSON without throwing', () => {
    const tags = createTag('{"not":"anArray"}');

    expect(() => extractLoggedTablesFromRunTags(tags)).not.toThrow();

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });

  test('should gracefully handle invalid artifact entries without throwing', () => {
    const tags = createTag(
      JSON.stringify([
        { type: 'table', path: '/valid.json' },
        { type: 'table' },
        { path: '/noType.json' },
        'notAnObject',
        null,
        undefined,
      ]),
    );

    expect(() => extractLoggedTablesFromRunTags(tags)).not.toThrow();

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual(['/valid.json']);
  });

  test('should deduplicate tables', () => {
    const tags = createTag(
      JSON.stringify([
        { type: 'table', path: '/table.json' },
        { type: 'table', path: '/table.json' },
      ]),
    );

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual(['/table.json']);
  });

  test('should handle empty array', () => {
    const tags = createTag('[]');

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });

  test('should handle null value in tag', () => {
    const tags = {
      [MLFLOW_LOGGED_ARTIFACTS_TAG]: {
        key: MLFLOW_LOGGED_ARTIFACTS_TAG,
        value: null as any,
      },
    };

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });

  test('should handle empty string value in tag', () => {
    const tags = createTag('');

    expect(() => extractLoggedTablesFromRunTags(tags)).not.toThrow();

    const result = extractLoggedTablesFromRunTags(tags);
    expect(result).toEqual([]);
  });
});
