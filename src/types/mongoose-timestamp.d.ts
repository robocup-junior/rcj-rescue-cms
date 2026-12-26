declare module 'mongoose-timestamp' {
  import type { Schema } from 'mongoose';
  function timestamps<T, M, Methods>(schema: Schema<T, M, Methods>): void;
  export = timestamps;
}
