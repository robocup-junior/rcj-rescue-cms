/** The legacy patch API accepts only keys already present in a document. */
interface PatchTarget {
  [key: string]: unknown;
  get?: (key: string) => unknown;
  markModified?: (key: string) => void;
}

export function copyProperties(source: object, target: object): Error | undefined {
  const input = source as Record<string, unknown>;
  const document = target as PatchTarget;
  for (const prop in input) {
    if (Array.isArray(source) ||
      (Object.prototype.hasOwnProperty.call(input, prop) &&
        (Object.prototype.hasOwnProperty.call(document, prop) ||
          (document.get !== undefined && document.get(prop) !== undefined)))) {
      const value = input[prop];
      if (typeof value === 'object' && document[prop] != null) {
        // Preserve the existing nested patch and Mongoose change tracking behavior.
        copyProperties(value as object, document[prop] as object);
        document.markModified?.(prop);
      } else if (value !== undefined) {
        document[prop] = value;
      }
    } else {
      return new Error(`Illegal key: ${prop}`);
    }
  }
}

/** Maze patches historically reject array additions and require Mongoose's getter for new keys. */
export function copyMazeProperties(source: object, target: object): Error | undefined {
  const input = source as Record<string, unknown>;
  const document = target as PatchTarget;
  for (const prop in input) {
    if (Object.prototype.hasOwnProperty.call(input, prop) &&
      (Object.prototype.hasOwnProperty.call(document, prop) || document.get!(prop) !== undefined)) {
      const value = input[prop];
      if (typeof value === 'object' && document[prop] != null) {
        copyMazeProperties(value as object, document[prop] as object);
        document.markModified?.(prop);
      } else if (value !== undefined) {
        document[prop] = value;
      }
    } else return new Error(`Illegal key: ${prop}`);
  }
}
