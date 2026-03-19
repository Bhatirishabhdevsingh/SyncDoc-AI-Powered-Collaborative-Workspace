import type { TextOperation } from "./types";

export function applyTextOperation(content: string, operation: TextOperation) {
  if (operation.type === "insert") {
    return (
      content.slice(0, operation.position) +
      (operation.text ?? "") +
      content.slice(operation.position)
    );
  }

  return (
    content.slice(0, operation.position) +
    content.slice(operation.position + (operation.length ?? 0))
  );
}

export function deriveTextOperation(
  previous: string,
  next: string,
  version: number
): TextOperation | null {
  if (previous === next) {
    return null;
  }

  let start = 0;
  while (
    start < previous.length &&
    start < next.length &&
    previous[start] === next[start]
  ) {
    start += 1;
  }

  let previousEnd = previous.length - 1;
  let nextEnd = next.length - 1;

  while (
    previousEnd >= start &&
    nextEnd >= start &&
    previous[previousEnd] === next[nextEnd]
  ) {
    previousEnd -= 1;
    nextEnd -= 1;
  }

  const removed = previous.slice(start, previousEnd + 1);
  const inserted = next.slice(start, nextEnd + 1);

  if (removed.length > 0 && inserted.length === 0) {
    return {
      type: "delete",
      position: start,
      length: removed.length,
      version
    };
  }

  if (inserted.length > 0 && removed.length === 0) {
    return {
      type: "insert",
      position: start,
      text: inserted,
      version
    };
  }

  if (removed.length > 0) {
    return {
      type: "delete",
      position: start,
      length: removed.length,
      version
    };
  }

  return {
    type: "insert",
    position: start,
    text: inserted,
    version
  };
}

export function deriveTextOperations(
  previous: string,
  next: string,
  version: number
) {
  if (previous === next) {
    return [] as TextOperation[];
  }

  let start = 0;
  while (
    start < previous.length &&
    start < next.length &&
    previous[start] === next[start]
  ) {
    start += 1;
  }

  let previousEnd = previous.length - 1;
  let nextEnd = next.length - 1;

  while (
    previousEnd >= start &&
    nextEnd >= start &&
    previous[previousEnd] === next[nextEnd]
  ) {
    previousEnd -= 1;
    nextEnd -= 1;
  }

  const removed = previous.slice(start, previousEnd + 1);
  const inserted = next.slice(start, nextEnd + 1);
  const operations: TextOperation[] = [];
  let currentVersion = version;

  if (removed.length > 0) {
    operations.push({
      type: "delete",
      position: start,
      length: removed.length,
      version: currentVersion
    });
    currentVersion += 1;
  }

  if (inserted.length > 0) {
    operations.push({
      type: "insert",
      position: start,
      text: inserted,
      version: currentVersion
    });
  }

  return operations;
}

