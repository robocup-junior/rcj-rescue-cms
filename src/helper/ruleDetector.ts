import { Types, Model } from 'mongoose';
import { lineRun } from '../models/lineRun';
import { mazeRun } from '../models/mazeRun';
import { simRun } from '../models/simRun';
import { competition, LEAGUES_JSON } from '../models/competition';

type Id = string | Types.ObjectId;
export interface RuleSelection { type: 'line' | 'maze' | 'simulation'; rule: string | undefined }
interface PopulatedRule { team: { league: string }; competition: { leagues: { league?: string; rule?: string }[] } }

async function fromRunId<T extends { competition: Types.ObjectId; team?: Types.ObjectId }>(model: Model<T>, id: Id): Promise<RuleSelection | -1 | '0'> {
  if (!Types.ObjectId.isValid(id)) return -1;
  try {
    const result = await model.findById(id, '-__v').populate<PopulatedRule>(['team', 'competition']).exec();
    const type = LEAGUES_JSON.find((league) => league.id == result!.team.league)!.type;
    const league = result!.competition.leagues.find((league) => league.league == result!.team.league)!;
    return { type, rule: league.rule };
  } catch {
    return '0';
  }
}

export async function getRuleFromLineRunId(id: Id) {
  const rule = await fromRunId(lineRun, id);
  return rule || null;
}
export async function getRuleFromMazeRunId(id: Id) {
  const rule = await fromRunId(mazeRun, id);
  return rule || null;
}
export async function getRuleFromSimulationRunId(id: Id) {
  const rule = await fromRunId(simRun, id);
  return rule || null;
}
export async function getRuleFromCompetitionId(id: Id): Promise<string | -1 | undefined> {
  if (!Types.ObjectId.isValid(id)) return -1;
  try {
    const result = await competition.findById(id, '-__v').exec();
    // Legacy competitions may carry this field; current seasons store rules per league.
    return (result as typeof result & { rule?: string })!.rule;
  } catch {
    return '0';
  }
}
export async function getLeagueTypeAndRule(competitionId: Id, leagueId: string): Promise<RuleSelection | null> {
  const comp = await competition.findById(competitionId, '-__v').exec();
  if (comp) {
    const league = comp.leagues.find((league) => league.league == leagueId);
    const type = LEAGUES_JSON.find((league) => league.id == leagueId)!.type;
    if (league) return { type, rule: league.rule };
  }
  return null;
}
