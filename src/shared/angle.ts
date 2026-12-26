/** Найкарацейшы паварот ад аднаго кірунку да другога. */
export const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
