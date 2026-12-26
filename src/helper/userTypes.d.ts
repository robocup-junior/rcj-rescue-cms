import type { HydratedDocument, Model, Types } from 'mongoose';

export type CompetitionId = string | Types.ObjectId;

export interface CompetitionAccess {
  id: Types.ObjectId;
  accessLevel: number;
  role: string[];
}

export interface AuthUser {
  admin?: boolean;
  superDuperAdmin?: boolean;
  competitions?: CompetitionAccess[];
}

export interface AuthRun {
  competition?: string | { _id: CompetitionId };
  sign: { captain: string };
  status: number;
}

export interface UserData {
  username: string;
  password: string;
  email?: string;
  salt?: string;
  admin: boolean;
  superDuperAdmin: boolean;
  competitions: {
    id: Types.ObjectId;
    accessLevel: number;
    role: string[];
  }[];
}

export interface UserMethods {
  updatePassword(password: string, callback: (error: Error | null) => void): void;
  comparePassword(candidate: string, callback: (matches: boolean) => void): void;
}

export type UserModel = Model<UserData, object, UserMethods>;
export type UserDocument = HydratedDocument<UserData, UserMethods>;
