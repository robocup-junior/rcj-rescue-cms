export type Rings = string | Record<string, string | undefined> | null | undefined;
export interface CognitiveTargetApi {
  COLORS: Record<string, string>;
  SIDE_CENTRES: Record<string, [number, number]>;
  code(rings: Rings): string;
  background(rings: Rings): string;
  style(rings: Rings): Record<string, string>;
  sideStyle(rings: Rings, side: string): Record<string, string>;
  circles(rings: Rings): { radius: number; color: string }[];
}
