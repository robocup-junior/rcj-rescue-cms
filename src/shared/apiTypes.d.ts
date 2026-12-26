/** Legacy upload/query callbacks may return a plain serializable message object. */
export interface ApiError {
  message: string;
  name?: string;
  code?: string | number;
  status?: number;
  stack?: string;
}
