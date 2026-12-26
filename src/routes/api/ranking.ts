import type { WithId } from '../../shared/runTypes';
import type { ReviewBlock, DocumentScoreDetail } from '../../shared/documentTypes';
import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { lineRun } from '../../models/lineRun';
import { mazeRun } from '../../models/mazeRun';
import { simRun } from '../../models/simRun';
import { user } from '../../models/user';
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import competitiondb = require('../../models/competition');
import { review } from '../../models/document';
import { VICTIMS } from '../../models/mazeMap';
import Decimal from 'decimal.js';
import access = require('../../helper/access');


interface RunTime { minutes: number; seconds: number }
type RankingRun<D> = Omit<D, 'team' | 'round' | 'time'> & {
  team: WithId<competitiondb.TeamData>;
  round: {name: string};
  time: RunTime;
  normalizedScore?: number;
  used?: boolean;
};
type LineGame = RankingRun<import('../../models/lineRun').LineRunData>;
type MazeGame = RankingRun<import('../../models/mazeRun').MazeRunData>;
type SimGame = RankingRun<import('../../models/simRun').SimRunData>;
interface GameSum {
  score?: number;
  normalizedScore?: number;
  normalizedScoreMean?: number;
  time?: RunTime;
  victims?: {live: number; dead: number; unknown: number} | {victimType?: string; zoneType?: string; count: number}[] | {type?: string; count: number}[];
  lops?: number;
  misidentification?: number;
  distKits?: number;
  exitBonus?: number;
}
interface TeamGames<G> {
  games: G[];
  gameSum: GameSum;
  technicalChallenge?: number;
  document?: {details: DocumentScoreDetail[]; score: number};
  team?: WithId<competitiondb.TeamData>;
  finalScore?: number;
}
type Ranked<G> = Omit<TeamGames<G>, 'games'> & {games: Record<string, Omit<G, 'team'>>};
interface RankingResponse<G> {
  mode: string;
  modeDetails: {nonNormalized: boolean; normalized: boolean; document: boolean; technicalChallenge: boolean};
  documentBlockTitles?: {_id: Types.ObjectId; i18n: ReviewBlock['i18n']}[];
  ranking?: Ranked<G>[];
  runGroups?: (string | undefined)[];
}
type DocumentTeam = Pick<competitiondb.TeamData, 'name' | 'teamCode' | 'country' | 'document'> & {
  _id: Types.ObjectId;
  details?: DocumentScoreDetail[];
  score?: number;
};

const MINIMUM_REVIEWER = 5


// For line
publicRouter.get('/:competitionId/:leagueId', access.anyone('kept to the staff until the league discloses it, by the handler'), async function (req, res, next) {
  const competition = req.params.competitionId;
  const league = req.params.leagueId;

  if (!ObjectId.isValid(competition)) {
    return next();
  }
  if (!competitiondb.LINE_LEAGUES.includes(league)) {
    return next();
  }

  let competitionDb = await competitiondb.competition.findById(competition).lean().exec();
  if (!competitionDb) return res.status(404).send("Could not find competition");
  let rankingSettings: {mode: string; disclose: boolean; num: number} | undefined = competitionDb.leagues.find(r => r.league == league);
  if (!rankingSettings) {
    rankingSettings = {
      mode: competitiondb.SUM_OF_BEST_N_GAMES,
      disclose: false,
      num: 20
    }
  }
  if (!rankingSettings.disclose && !auth.authCompetition(
    req.user,
    competition,
    ACCESSLEVELS.VIEW
  )) {
    return res.status(401).send();
  }
  if (!rankingSettings) return res.status(404).send("Could not find league");
  let sumGameNumber = rankingSettings.num;
  let rankingMode = rankingSettings.mode;

  let allRunsDb = await lineRun.find({
    competition: competition
  }).select("team score normalizationGroup LoPs rescueOrder nl isNL time startTime round adjustment")
  .populate([
    {
      path: 'team',
      select: 'name teamCode league'
    },
    {
      path: 'round',
      select: 'name'
    }
  ]).lean<LineGame[]>().exec();

  let allRunsLeague = allRunsDb.filter(r => r.team.league == league);
  let allRounds =[...new Set(allRunsLeague.map(r => r.round.name))].sort();
  let allNormGroups =[...new Set(allRunsLeague.map(r => r.normalizationGroup))].sort();

  // Apply score adjustment
  allRunsLeague.map(run => {
    if (run.adjustment != null) {
      run.score = new Decimal(run.score).times((run.adjustment + 100) / 100).toNumber();
    }
  });

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    let normGroups = allRunsLeague.map(r => r.normalizationGroup);
    normGroups = [...new Set(normGroups)];
    let maxScore: Record<string, number> = {};
    for (let n of normGroups) {
      maxScore[String(n)] = Math.max(...allRunsLeague.filter(run => run.normalizationGroup == n).map(run => run.score))
    }
    allRunsLeague.map(run => {
      if (maxScore[String(run.normalizationGroup)] == 0) run.normalizedScore = 0;
      else run.normalizedScore = run.score / maxScore[String(run.normalizationGroup)];
    })
  }

  let teamRuns: Record<string, TeamGames<LineGame>> = {};
  for (let run of allRunsLeague) {
    if (teamRuns[String(run.team._id)] == null) teamRuns[String(run.team._id)] = { games: [], gameSum: {} };
    teamRuns[String(run.team._id)].games.push(run);
  }

  Object.keys(teamRuns).map(e => {
    teamRuns[String(e)].gameSum = {};
    let bestRuns;
    if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
      teamRuns[String(e)].games.sort(sortRunsNormalized)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.normalizedScore = sum(bestRuns.map(run => run.normalizedScore));
      teamRuns[String(e)].gameSum.normalizedScoreMean = teamRuns[String(e)].gameSum.normalizedScore! / bestRuns.length;
    } else {
      teamRuns[String(e)].games.sort(sortRuns)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.score = sum(bestRuns.map(run => run.score));
    }

    // Mark used or not
    teamRuns[String(e)].games.map((run, index) => {
      if (index < sumGameNumber) run.used = true;
      else run.used = false;
    })

    // Sum of the time
    const seconds = sum(bestRuns.map(run => run.time.seconds));
    teamRuns[String(e)].gameSum.time = {
      minutes: sum(bestRuns.map(run => run.time.minutes)) + Math.floor(seconds / 60),
      seconds: seconds % 60
    };

    // Sum of the victims
    if (teamRuns[String(e)].games[0].isNL) { //NL
      teamRuns[String(e)].gameSum.victims = {
        live: sum(bestRuns.map(run => run.nl!.liveVictim.filter(l => l.found && l.identified).length)),
        dead: sum(bestRuns.map(run => run.nl!.deadVictim.filter(l => l.found && l.identified).length)),
        unknown: sum(bestRuns.map(run => run.nl!.liveVictim.filter(l => l.found && !l.identified).length + run.nl!.deadVictim.filter(l => l.found && !l.identified).length))
      };
    } else { // WL
      teamRuns[String(e)].gameSum.victims = bestRuns.flatMap(run => run.rescueOrder).reduce<{victimType?: string; zoneType?: string; count: number}[]>(function (result, current) {
        var element = result.find(p => p.victimType == current.victimType && p.zoneType == current.zoneType);
        if (element) {
          element.count ++;
        } else {
          result.push({
            victimType: current.victimType,
            zoneType: current.zoneType,
            count: 1
          });
        }
        return result;
      }, []);
    }

    // Sum of the LoPs
    teamRuns[String(e)].gameSum.lops = sum(bestRuns.map(run => sum(run.LoPs)));

    // Set default score
    teamRuns[String(e)].technicalChallenge = 0;
  })

  let result: RankingResponse<LineGame> = {
    mode: rankingMode,
    modeDetails: {
      nonNormalized: competitiondb.NON_NORMALIZED_RANKING_MODE.includes(rankingMode),
      normalized: competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode),
      document: competitiondb.DOCUMENT_RANKING_MODE.includes(rankingMode),
      technicalChallenge: competitiondb.TECHNICAL_CHALLENGE_RANKING_MODE.includes(rankingMode)
    }
  };

  if (result.modeDetails.document) {
    let documentResult = await getDocumentScore(competition, league);
    if (!documentResult) return res.status(404).send("Could not find competition");
    let documentScore = documentResult.result;
    result.documentBlockTitles = documentResult.blockTitles;
    for (let d of documentScore) {
      if (teamRuns[String(d._id)]) {
        teamRuns[String(d._id)].document = {
          details: d.details!,
          score: d.score!
        };
      }
      
    }
  }

  if (result.modeDetails.technicalChallenge) {
    let tcResult = await getTechnicalChallengeScore(competition, league);
    for (let tc of tcResult) {
      if (teamRuns[String(tc.teamId)]) {
        teamRuns[String(tc.teamId)].technicalChallenge = tc.score;
      }
    }
  }

  let ranking = Object.values(teamRuns).map(r => {
    r.team = r.games[0].team;
    r.games.map(g => Reflect.deleteProperty(g, 'team'));
    // Publish grouped games after array sorting and accumulation have finished.
    const games = r.games.reduce<Record<string, Omit<LineGame, 'team'>>>((accumulator, value) => ({
      ...accumulator,
      [String(competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode) ? value.normalizationGroup : value.round.name)]: value
    }), {});
    return {...r, games};
  });

  switch(rankingMode) {
    case competitiondb.SUM_OF_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.score);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.normalizedScoreMean);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT:
      ranking.map(r => r.finalScore = 0.8* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score);
      break;
    case competitiondb.GAMES_DOCUMENT_CHALLENGE:
      ranking.map(r => r.finalScore = 0.6* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score + 0.2 * r.technicalChallenge!);
      break;
  }

  ranking.sort(sortFinalScore);
  result.ranking = ranking;

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    result.runGroups = allNormGroups;
  } else {
    result.runGroups = allRounds;
  }

  res.status(200).send(result);
});

// For maze
publicRouter.get('/:competitionId/:leagueId', access.anyone('kept to the staff until the league discloses it, by the handler'), async function (req, res, next) {
  const competition = req.params.competitionId;
  const league = req.params.leagueId;

  if (!ObjectId.isValid(competition)) {
    return next();
  }
  if (!competitiondb.MAZE_LEAGUES.includes(league)) {
    return next();
  }

  let competitionDb = await competitiondb.competition.findById(competition).lean().exec();
  if (!competitionDb) return res.status(404).send("Could not find competition");
  let rankingSettings: {mode: string; disclose: boolean; num: number} | undefined = competitionDb.leagues.find(r => r.league == league);
  if (!rankingSettings) return res.status(404).send("Could not find league");
  if (!rankingSettings.disclose && !auth.authCompetition(
    req.user,
    competition,
    ACCESSLEVELS.VIEW
  )) {
    return res.status(401).send();
  }
  if (!rankingSettings) return res.status(404).send("Could not find league");
  let sumGameNumber = rankingSettings.num;
  let rankingMode = rankingSettings.mode;

  let allRunsDb = await mazeRun.find({
    competition: competition
  }).select("team score normalizationGroup LoPs misidentification foundVictims distKits exitBonus time startTime round adjustment")
  .populate([
    {
      path: 'team',
      select: 'name teamCode league'
    },
    {
      path: 'round',
      select: 'name'
    }
  ]).lean<MazeGame[]>().exec();

  let allRunsLeague = allRunsDb.filter(r => r.team.league == league);
  let allRounds =[...new Set(allRunsLeague.map(r => r.round.name))].sort();
  let allNormGroups =[...new Set(allRunsLeague.map(r => r.normalizationGroup))].sort();

  // Apply score adjustment
  allRunsLeague.map(run => {
    if (run.adjustment != null) {
      run.score = new Decimal(run.score).times((run.adjustment + 100) / 100).toNumber();
    }
  });

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    let normGroups = allRunsLeague.map(r => r.normalizationGroup);
    normGroups = [...new Set(normGroups)];
    let maxScore: Record<string, number> = {};
    for (let n of normGroups) {
      maxScore[String(n)] = Math.max(...allRunsLeague.filter(run => run.normalizationGroup == n).map(run => run.score))
    }
    allRunsLeague.map(run => {
      if (maxScore[String(run.normalizationGroup)] == 0) run.normalizedScore = 0;
      else run.normalizedScore = run.score / maxScore[String(run.normalizationGroup)];
    })
  }

  let teamRuns: Record<string, TeamGames<MazeGame>> = {};
  for (let run of allRunsLeague) {
    if (teamRuns[String(run.team._id)] == null) teamRuns[String(run.team._id)] = { games: [], gameSum: {} };
    teamRuns[String(run.team._id)].games.push(run);
  }

  Object.keys(teamRuns).map(e => {
    teamRuns[String(e)].gameSum = {};
    let bestRuns;
    if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
      teamRuns[String(e)].games.sort(sortRunsNormalized)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.normalizedScore = sum(bestRuns.map(run => run.normalizedScore));
      teamRuns[String(e)].gameSum.normalizedScoreMean = teamRuns[String(e)].gameSum.normalizedScore! / bestRuns.length;
    } else {
      teamRuns[String(e)].games.sort(sortRuns)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.score = sum(bestRuns.map(run => run.score));
    }

    // Mark used or not
    teamRuns[String(e)].games.map((run, index) => {
      if (index < sumGameNumber) run.used = true;
      else run.used = false;
    })

    // Sum of the time
    const seconds = sum(bestRuns.map(run => run.time.seconds));
    teamRuns[String(e)].gameSum.time = {
      minutes: sum(bestRuns.map(run => run.time.minutes)) + Math.floor(seconds / 60),
      seconds: seconds % 60
    };

    // Sum of the victims
    teamRuns[String(e)].gameSum.victims = bestRuns.flatMap(run => run.foundVictims).reduce<{type?: string; count: number}[]>(function (result, current) {
      var element = result.find(p => p.type == current.type);
      if (element) {
        element.count += current.count;
      } else {
        result.push({
          type: current.type,
          count: current.count
        });
      }
      return result;
    }, []).sort((a,b) => VICTIMS.indexOf(a.type!) - VICTIMS.indexOf(b.type!));


    // Sum of the LoPs
    teamRuns[String(e)].gameSum.lops = sum(bestRuns.map(run => run.LoPs));

    // Sum of the misidentification
    teamRuns[String(e)].gameSum.misidentification = sum(bestRuns.map(run => run.misidentification));

    // Sum of the distKits
    teamRuns[String(e)].gameSum.distKits = sum(bestRuns.map(run => run.distKits));

    // Sum of the exitBonus
    teamRuns[String(e)].gameSum.exitBonus = sum(bestRuns.map(run => run.exitBonus ? 1:0));

    // Set default score
    teamRuns[String(e)].technicalChallenge = 0;
  })

  let result: RankingResponse<MazeGame> = {
    mode: rankingMode,
    modeDetails: {
      nonNormalized: competitiondb.NON_NORMALIZED_RANKING_MODE.includes(rankingMode),
      normalized: competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode),
      document: competitiondb.DOCUMENT_RANKING_MODE.includes(rankingMode),
      technicalChallenge: competitiondb.TECHNICAL_CHALLENGE_RANKING_MODE.includes(rankingMode)
    }
  };

  if (result.modeDetails.document) {
    let documentResult = await getDocumentScore(competition, league);
    if (!documentResult) return res.status(404).send("Could not find competition");
    let documentScore = documentResult.result;
    result.documentBlockTitles = documentResult.blockTitles;
    for (let d of documentScore) {
      if (teamRuns[String(d._id)]) {
        teamRuns[String(d._id)].document = {
          details: d.details!,
          score: d.score!
        };
      }
    }
  }

  if (result.modeDetails.technicalChallenge) {
    let tcResult = await getTechnicalChallengeScore(competition, league);
    for (let tc of tcResult) {
      if (teamRuns[String(tc.teamId)]) {
        teamRuns[String(tc.teamId)].technicalChallenge = tc.score;
      }
    }
  }

  let ranking = Object.values(teamRuns).map(r => {
    r.team = r.games[0].team;
    r.games.map(g => Reflect.deleteProperty(g, 'team'));
    // Publish grouped games after array sorting and accumulation have finished.
    const games = r.games.reduce<Record<string, Omit<MazeGame, 'team'>>>((accumulator, value) => ({
      ...accumulator,
      [String(competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode) ? value.normalizationGroup : value.round.name)]: value
    }), {});
    return {...r, games};
  });

  switch(rankingMode) {
    case competitiondb.SUM_OF_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.score);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.normalizedScoreMean);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT:
      ranking.map(r => r.finalScore = 0.8* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score);
      break;
    case competitiondb.GAMES_DOCUMENT_CHALLENGE:
      ranking.map(r => r.finalScore = 0.6* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score + 0.2 * r.technicalChallenge!);
      break;
  }

  ranking.sort(sortFinalScore);
  result.ranking = ranking;

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    result.runGroups = allNormGroups;
  } else {
    result.runGroups = allRounds;
  }

  res.status(200).send(result);
});

// For simulation
publicRouter.get('/:competitionId/:leagueId', access.anyone('kept to the staff until the league discloses it, by the handler'), async function (req, res, next) {
  const competition = req.params.competitionId;
  const league = req.params.leagueId;

  if (!ObjectId.isValid(competition)) {
    return next();
  }
  if (!competitiondb.SIM_LEAGUES.includes(league)) {
    return next();
  }

  let competitionDb = await competitiondb.competition.findById(competition).lean().exec();
  if (!competitionDb) return res.status(404).send("Could not find competition");
  let rankingSettings: {mode: string; disclose: boolean; num: number} | undefined = competitionDb.leagues.find(r => r.league == league);
  if (!rankingSettings) return res.status(404).send("Could not find league");
  if (!rankingSettings.disclose && !auth.authCompetition(
    req.user,
    competition,
    ACCESSLEVELS.VIEW
  )) {
    return res.status(401).send();
  }
  if (!rankingSettings) return res.status(404).send("Could not find league");
  let sumGameNumber = rankingSettings.num;
  let rankingMode = rankingSettings.mode;

  let allRunsDb = await simRun.find({
    competition: competition
  }).select("team score normalizationGroup time startTime round adjustment")
  .populate([
    {
      path: 'team',
      select: 'name teamCode league'
    },
    {
      path: 'round',
      select: 'name'
    }
  ]).lean<SimGame[]>().exec();

  let allRunsLeague = allRunsDb.filter(r => r.team.league == league);
  let allRounds =[...new Set(allRunsLeague.map(r => r.round.name))].sort();
  let allNormGroups =[...new Set(allRunsLeague.map(r => r.normalizationGroup))].sort();

  // Apply score adjustment
  allRunsLeague.map(run => {
    if (run.adjustment != null) {
      run.score = new Decimal(run.score).times((run.adjustment + 100) / 100).toNumber();
    }
  });

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    let normGroups = allRunsLeague.map(r => r.normalizationGroup);
    normGroups = [...new Set(normGroups)];
    let maxScore: Record<string, number> = {};
    for (let n of normGroups) {
      maxScore[String(n)] = Math.max(...allRunsLeague.filter(run => run.normalizationGroup == n).map(run => run.score))
    }
    allRunsLeague.map(run => {
      if (maxScore[String(run.normalizationGroup)] == 0) run.normalizedScore = 0;
      else run.normalizedScore = run.score / maxScore[String(run.normalizationGroup)];
    })
  }

  let teamRuns: Record<string, TeamGames<SimGame>> = {};
  for (let run of allRunsLeague) {
    if (teamRuns[String(run.team._id)] == null) teamRuns[String(run.team._id)] = { games: [], gameSum: {} };
    teamRuns[String(run.team._id)].games.push(run);
  }

  Object.keys(teamRuns).map(e => {
    teamRuns[String(e)].gameSum = {};
    let bestRuns;
    if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
      teamRuns[String(e)].games.sort(sortRunsNormalized)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.normalizedScore = sum(bestRuns.map(run => run.normalizedScore));
      teamRuns[String(e)].gameSum.normalizedScoreMean = teamRuns[String(e)].gameSum.normalizedScore! / bestRuns.length;
    } else {
      teamRuns[String(e)].games.sort(sortRuns)
      bestRuns = teamRuns[String(e)].games.slice(0, sumGameNumber);
      teamRuns[String(e)].gameSum.score = sum(bestRuns.map(run => run.score));
    }

    // Mark used or not
    teamRuns[String(e)].games.map((run, index) => {
      if (index < sumGameNumber) run.used = true;
      else run.used = false;
    })

    // Sum of the time
    const seconds = sum(bestRuns.map(run => run.time.seconds));
    teamRuns[String(e)].gameSum.time = {
      minutes: sum(bestRuns.map(run => run.time.minutes)) + Math.floor(seconds / 60),
      seconds: seconds % 60
    };

    // Set default score
    teamRuns[String(e)].technicalChallenge = 0;
  })

  let result: RankingResponse<SimGame> = {
    mode: rankingMode,
    modeDetails: {
      nonNormalized: competitiondb.NON_NORMALIZED_RANKING_MODE.includes(rankingMode),
      normalized: competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode),
      document: competitiondb.DOCUMENT_RANKING_MODE.includes(rankingMode),
      technicalChallenge: competitiondb.TECHNICAL_CHALLENGE_RANKING_MODE.includes(rankingMode)
    }
  };

  if (result.modeDetails.document) {
    let documentResult = await getDocumentScore(competition, league);
    if (!documentResult) return res.status(404).send("Could not find competition");
    let documentScore = documentResult.result;
    result.documentBlockTitles = documentResult.blockTitles;
    for (let d of documentScore) {
      if (teamRuns[String(d._id)]) {
        teamRuns[String(d._id)].document = {
          details: d.details!,
          score: d.score!
        };
      }
    }
  }

  if (result.modeDetails.technicalChallenge) {
    let tcResult = await getTechnicalChallengeScore(competition, league);
    for (let tc of tcResult) {
      if (teamRuns[String(tc.teamId)]) {
        teamRuns[String(tc.teamId)].technicalChallenge = tc.score;
      }
    }
  }

  let ranking = Object.values(teamRuns).map(r => {
    r.team = r.games[0].team;
    r.games.map(g => Reflect.deleteProperty(g, 'team'));
    // Publish grouped games after array sorting and accumulation have finished.
    const games = r.games.reduce<Record<string, Omit<SimGame, 'team'>>>((accumulator, value) => ({
      ...accumulator,
      [String(competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode) ? value.normalizationGroup : value.round.name)]: value
    }), {});
    return {...r, games};
  });

  switch(rankingMode) {
    case competitiondb.SUM_OF_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.score);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES:
      ranking.map(r => r.finalScore = r.gameSum.normalizedScoreMean);
      break;
    case competitiondb.MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT:
      ranking.map(r => r.finalScore = 0.8* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score);
      break;
    case competitiondb.GAMES_DOCUMENT_CHALLENGE:
      ranking.map(r => r.finalScore = 0.6* r.gameSum.normalizedScoreMean! + 0.2 * r.document!.score + 0.2 * r.technicalChallenge!);
      break;
  }

  ranking.sort(sortFinalScore);
  result.ranking = ranking;

  if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingMode)) {
    result.runGroups = allNormGroups;
  } else {
    result.runGroups = allRounds;
  }

  res.status(200).send(result);
});

function sortRuns(a: {score: number; time: RunTime}, b: {score: number; time: RunTime}) {
  if (a.score == b.score) {
      if (a.time.minutes < b.time.minutes) {
          return -1
      } else if (a.time.minutes > b.time.minutes) {
          return 1
      } else if (a.time.seconds < b.time.seconds) {
          return -1
      } else if (a.time.seconds > b.time.seconds) {
          return 1
      } else {
          return 0
      }
  } else {
      return b.score - a.score
  }
}

function sortRunsNormalized(a: {normalizedScore?: number; time: RunTime}, b: {normalizedScore?: number; time: RunTime}) {
  if (a.normalizedScore == b.normalizedScore) {
      if (a.time.minutes < b.time.minutes) {
          return -1
      } else if (a.time.minutes > b.time.minutes) {
          return 1
      } else if (a.time.seconds < b.time.seconds) {
          return -1
      } else if (a.time.seconds > b.time.seconds) {
          return 1
      } else {
          return 0
      }
  } else {
      return b.normalizedScore! - a.normalizedScore!
  }
}

function sortFinalScore(a: {finalScore?: number; gameSum: GameSum}, b: {finalScore?: number; gameSum: GameSum}) {
  if (a.finalScore == b.finalScore) {
      if (a.gameSum.time!.minutes < b.gameSum.time!.minutes) {
          return -1
      } else if (a.gameSum.time!.minutes > b.gameSum.time!.minutes) {
          return 1
      } else if (a.gameSum.time!.seconds < b.gameSum.time!.seconds) {
          return -1
      } else if (a.gameSum.time!.seconds > b.gameSum.time!.seconds) {
          return 1
      } else {
          return 0
      }
  } else {
      return b.finalScore! - a.finalScore!
  }
}

function sum(array: (number | undefined)[]): number {
  if (array.length == 0) return 0;
  return array.reduce<number>(function(a, b) {
    return Number(a) + Number(b);
  }, 0);
}

adminRouter.get('/:competitionId/:leagueId/document', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), async function (req, res, next) {
  const competition = req.params.competitionId;
  const league = req.params.leagueId;

  if (!ObjectId.isValid(competition)) {
    return next();
  }
  if (!competitiondb.LEAGUES.includes(league)) {
    return next();
  }

  if (!auth.authCompetition(req.user, competition, ACCESSLEVELS.ADMIN)) {
    return res.status(403).send("User access permission error");
  }

  let result = await getDocumentScore(competition, league);
  if (!result) return res.status(404).send("Could not find competition");
  res.status(200).send(result.result);
});

async function getDocumentScore(competitionId: string, leagueId: string) {
  // Retrieve review questions
  let competitionDb = await competitiondb.competition.findById(competitionId).lean().exec();
  if (competitionDb == null) return null;
  let leagueInfo = competitionDb.documents!.leagues.find(d => d.league == leagueId)
  let reviewQuestions: ReviewBlock[] = [];
  if (leagueInfo) {
    reviewQuestions = leagueInfo.review as ReviewBlock[];
  }

  // Retrieve all temas of the league
  let teamsDb = await competitiondb.team.find({
    competition: competitionId,
    league: leagueId
  }).select("name teamCode country document.penalty").lean<DocumentTeam[]>().exec();
  let teamIds = teamsDb.map(t => t._id);

  // Retrieve all review results
  let reviewResults = await review.find({
    competition: competitionId,
    team: { $in: teamIds }
  }).lean<(Omit<import('../../models/document').ReviewData, 'comments'> & {comments: Record<string, string>})[]>().exec();

  // Retrieve all users who has INTERVIEW role for this competition
  let users = await user.find().lean().exec();
  let authorizedUsers = users.filter((u) => u.competitions.some((c) => String(c.id) == competitionId && c.role.includes("INTERVIEW"))).map((u) => u._id);

  // Questions list
  let questions: Record<string, Types.ObjectId[]> = {};
  let weights: Record<string, number> = {};
  let blockTitles: {_id: Types.ObjectId; i18n: ReviewBlock['i18n']}[] = [];
  let questionReviewerAssignments: Record<string, ReviewBlock['assignedReviewers']> = {};
  for (let block of reviewQuestions) {
    if (block.weight == 0) continue;
    weights[String(block._id)] = block.weight;
    blockTitles.push({
      _id: block._id,
      i18n: block.i18n
    });
    for (let question of block.questions) {
      if (question.type == "scale") {
        if (questions[String(block._id)] == null) questions[String(block._id)] = [];
        questions[String(block._id)].push(question._id);
        questionReviewerAssignments[String(question._id)] = block.assignedReviewers;
      }
    }
  }


  let result: DocumentTeam[] = [];
  let blockScores: Record<string, number[]> = {};
  // Calculate team's document score
  for (let team of teamsDb) {
    let penalty = (100 - team.document!.penalty) / 100;
    let reviewTeam = reviewResults.filter(r => r.team!.equals(team._id));
    let comments: Record<string, string[]> = {};
    for (let review of reviewTeam) {
      for (const [key, value] of Object.entries(review.comments)) {
        if (comments[key] == null) comments[key] = [];
        if (value == '') continue;

        let assignments = questionReviewerAssignments[key];
        if (assignments == undefined) continue;
        if(authorizedUsers.some((au) => au.equals(review.reviewer!))) {
          if (assignments.length == 0 || assignments.some((a) => a.reviewerId!.equals(review.reviewer!) && (a.teamIds.some((t) => t.equals(team._id)) || a.teamIds.length == 0))) {
            comments[key].push(value);
          }
        }
      }
    }
    
    team.details = [];
    for (let blockId in questions) {
      let blockScore = 0;
      let blockReviewerNum = [];
      let expectedReviewerNum = [];
      for (let questionId of questions[blockId]) {
        let expectedReviewerCount = 0;
        if (questionReviewerAssignments[String(questionId)].length == 0) {
          expectedReviewerCount += authorizedUsers.length;
        } else {
          for (let r of questionReviewerAssignments[String(questionId)]) {
            if (r.teamIds.length == 0) {
              expectedReviewerCount++;
              continue;
            }
            if (r.teamIds.some((t) => t.equals(team._id))) {
              expectedReviewerCount++;
              continue;
            }
          }
        }
        expectedReviewerNum.push(expectedReviewerCount);

        if (comments[String(questionId)] == null) {
          blockReviewerNum.push(0);
          continue;
        }

        let ratings = comments[String(questionId)].map(str => parseInt(str));
        let numReviewer = ratings.length;
        blockReviewerNum.push(numReviewer);

        let score = 0;
        if (numReviewer >= MINIMUM_REVIEWER) {
          let min = Math.min(...ratings);
          let max = Math.max(...ratings);
          score = (sum(ratings) - min - max) / (numReviewer - 2);
        } else if (numReviewer > 0) {
          score = sum(ratings) / numReviewer;
        }
        blockScore += score * penalty;
      }
      
      team.details.push({
        blockId,
        score: blockScore,
        warning: (blockReviewerNum.toString() != expectedReviewerNum.toString()) ||  Math.max(...expectedReviewerNum) == 0,
        reviewerNum: Math.min(...blockReviewerNum),
        expectedReviewerNum: Math.max(...expectedReviewerNum)
      })
      if (blockScores[blockId] == null) blockScores[blockId] = [];
      blockScores[blockId].push(blockScore);
    }
    result.push(team);
  }

  // Calculate normalized score
  for (let team of result) {
    let score = 0;
    for (let block of team.details!) {
      let maxScore = Math.max(...blockScores[block.blockId]);
      if (maxScore == 0) block.normalizedScore = 0;
      else block.normalizedScore = block.score / maxScore;
      score += block.normalizedScore! * weights[block.blockId];
      block.weight = weights[block.blockId];
    }
    team.score = score;
  }

  return {
    result,
    blockTitles
  }
}

async function getTechnicalChallengeScore(competitionId: string, leagueId: string) {
  let data = (await competitiondb.technicalChallenge
    .find({
      competition: competitionId
    })
    .populate<{team: WithId<competitiondb.TeamData>}>({
      path:'team',
      match: {'league': {$eq: leagueId}}
     })
    .exec()).filter(d => d.team != null);
  let maxScore = Math.max(...data.map(d => d.score));

  if (maxScore == 0) {
    return data.map((d) => ({
      teamId: d.team._id,
      rawScore: d.score,
      score: 1
    }));
  } else {
    return data.map((d) => ({
      teamId: d.team._id,
      rawScore: d.score,
      score: d.score / maxScore
    }));
  }
}

publicRouter.all('*', function (req, res, next) {
  next();
});
privateRouter.all('*', function (req, res, next) {
  next();
});

export { publicRouter as public };

export { privateRouter as private };

export { adminRouter as admin };
