import { ACCESSLEVELS, user } from '../models/user';
import type { AuthUser, AuthRun, CompetitionId } from './userTypes';

export async function authCompetitionRole(authUser: AuthUser | string | null | undefined, competitionId: CompetitionId | undefined, expectedRole: string): Promise<boolean> {
  let userObj: AuthUser | string | null | undefined = authUser;
  if (userObj == undefined) return false;
  if (typeof(userObj) == "string" || userObj.competitions == undefined) {
    userObj = await user.findById(userObj).lean().exec();
    if (userObj == undefined) return false;
  }
  if (userObj.superDuperAdmin) return true;
  const comp = userObj.competitions!.find((c) => c.id.equals(competitionId!));
  return comp != null && comp.role.includes(expectedRole);
}

export function authCompetition(user: AuthUser | null | undefined, competitionId: CompetitionId | undefined, level: number): boolean {
  if (user == null) {
    return false;
  }

  if (user.superDuperAdmin) {
    return true;
  }
  if (user.competitions != undefined) {
    return user.competitions.some(
      (c) => c.id.toString() == competitionId && c.accessLevel >= level
    );
  }
  return false;
}

export function authViewRun(user: AuthUser | null | undefined, run: AuthRun | null | undefined, level: number, preparation = false): 0 | 1 | 2 {
  let competitionId;
  if (run == null) {
    return 0;
  }

  if (user == null) {
    if (run.sign.captain != '' || run.status == 6) {
      if (preparation) return 0;
      return 2;
    }
    return 0;
  }

  if (user.superDuperAdmin) {
    return 1;
  }

  if (run.competition != undefined && typeof(run.competition) == "string") {
    competitionId = run.competition;
  } else if (run.competition != undefined && typeof(run.competition) == "object") {
    competitionId = run.competition._id;
  }
  if (authCompetition(user, competitionId, level)) {
    return 1;
  }
  if (run.sign.captain != '' || run.status == 6) {
    if (preparation) return 0;
    return 2;
  }
  return 0;
}

export function authJudgeRun(user: AuthUser | null | undefined, run: Pick<AuthRun, 'competition'> | null | undefined, level: number): boolean {
  let competitionId;
  if (run == null) {
    return false;
  }
  if (user == null) {
    return false;
  }

  if (user.superDuperAdmin) {
    return true;
  }
  if (run.competition != undefined && run.competition.constructor == String) {
    competitionId = run.competition as string;
  } else if (
    run.competition != undefined &&
    run.competition.constructor == Object
  ) {
    competitionId = (run.competition as { _id: CompetitionId })._id;
  }
  if (authCompetition(user, competitionId, level)) {
    return true;
  }
  return false;
}

export function competitionLevel(user: AuthUser | null | undefined, competitionId: CompetitionId | null | undefined): number {
  if (user == null) {
    return ACCESSLEVELS.NONE;
  }
  if (competitionId == null) {
    return ACCESSLEVELS.NONE;
  }
  if (user.superDuperAdmin) {
    return ACCESSLEVELS.SUPERADMIN;
  }
  if (user.competitions != undefined) {
    const cp = user.competitions.find((c) => c.id.toString() == competitionId);
    if (cp) return cp.accessLevel;
  }
  return ACCESSLEVELS.NONE;
}

export const NO_AUTHORITY = { msg: 'You have no authority to access this api' };
