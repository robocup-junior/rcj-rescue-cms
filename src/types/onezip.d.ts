declare module 'onezip' {
  import { EventEmitter } from 'node:events';
  interface ExtractEvents { progress: [percent: number]; error: [error: Error]; end: [] }
  class Extraction extends EventEmitter<ExtractEvents> { abort(): void }
  export function extract(file: string, destination: string): Extraction;
}
