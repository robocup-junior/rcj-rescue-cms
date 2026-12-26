import fs = require('node:fs');
import path = require('node:path');
import { LEAGUES_JSON } from '../models/competition';
import type { StandardLineScoreRun, EntryLineScoreRun, MazeScoreRun, LineScore, MazeScore } from './scoringTypes';

type LineInput = StandardLineScoreRun & EntryLineScoreRun;
interface RuleSet {
  calculateLineScore(run: LineInput): LineScore | undefined;
  calculateMazeScore(run: MazeScoreRun): MazeScore;
}
interface LeagueContext {
  team: { league: string };
  competition: { leagues: { league?: string; rule?: string }[] };
}
export type ScoringInput = LeagueContext & (StandardLineScoreRun | EntryLineScoreRun | MazeScoreRun);
const rules: Record<string, RuleSet> = {};
const scoreCalculatorPath = path.join(__dirname, 'scoreCalculatorRules');
fs.readdirSync(scoreCalculatorPath).forEach((file) => {
  rules[file.replace(/\.js$/, '')] = require(`./scoreCalculatorRules/${file}`) as RuleSet;
});
export function calculateScore(run: LeagueContext & (StandardLineScoreRun | EntryLineScoreRun)): LineScore | undefined;
export function calculateScore(run: LeagueContext & MazeScoreRun): MazeScore | undefined;
export function calculateScore(run: ScoringInput): LineScore | MazeScore | undefined {
  const type = LEAGUES_JSON.find((league) => league.id == run.team.league)!.type;
  const league = run.competition.leagues.find((league) => league.league == run.team.league)!;
  const ruleSet = rules[league.rule!];
  if (type == 'line') return ruleSet.calculateLineScore(run as LeagueContext & LineInput);
  return ruleSet.calculateMazeScore(run as LeagueContext & MazeScoreRun);
}
