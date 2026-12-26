import type { SendMailOptions } from 'nodemailer';
import type { Types } from 'mongoose';
import type { AuthUser } from '../helper/userTypes';

export interface MailJobData { message: SendMailOptions; mailDbID?: string | Types.ObjectId | null }
export interface BackupRequest { competitionId: string | Types.ObjectId; fullBackup: boolean; mode: string }
export interface RestoreRequest { folder: string; user: AuthUser & { _id: string | Types.ObjectId } }
/** The existing worker replaces its payload with progress/cleanup state while running. */
export interface BackupState extends Partial<BackupRequest & RestoreRequest> { folderName?: number }
export interface BackupRecord extends Record<string, unknown> {
  _id: string;
  competition?: string;
  username?: string;
  superDuperAdmin?: boolean;
  competitions?: { id: string; accessLevel: number; role: string[] }[];
}
