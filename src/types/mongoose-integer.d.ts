declare module 'mongoose-integer' {
  import type { Schema } from 'mongoose';
  function integer<T, M, Methods>(schema: Schema<T, M, Methods>): void;
  export = integer;
}
