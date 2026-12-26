import type { Types } from 'mongoose';
import type { CompetitionData } from '../models/competition';
export type DocumentSettings = NonNullable<CompetitionData['documents']>;
export type DocumentLeague = DocumentSettings['leagues'][number];
export type ReviewQuestion = DocumentLeague['review'][number]['questions'][number] & {_id: Types.ObjectId};
export type ReviewBlock = Omit<DocumentLeague['review'][number], 'questions'> & {_id: Types.ObjectId; questions: ReviewQuestion[]};
export interface DocumentScoreDetail {
  blockId: string;
  score: number;
  warning: boolean;
  reviewerNum: number;
  expectedReviewerNum: number;
  normalizedScore?: number;
  weight?: number;
}
