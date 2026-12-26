import async = require('async');

type ResultCallback<T> = (error?: Error | null, result?: T) => void;
type Tasks<R> = { [K in keyof R]: (callback: ResultCallback<R[K]>) => void };

/** async.parallel's published types lose the per-key result types for heterogeneous tasks. */
export function parallel<R extends object>(tasks: Tasks<R>, callback: (error: Error | undefined, results: R) => void): void {
  async.parallel<unknown>(tasks, (error, results) => callback(error, results as R));
}
