import type { RunReferences, RunResponse, PopulatedLineMap } from '../../shared/runTypes';
import { copyProperties } from '../../helper/copyProperties';
import type { Server as SocketServer } from 'socket.io';
import type { ApiError } from '../../shared/apiTypes';
import express = require('express');
import multer = require('multer');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import { lineRun } from '../../models/lineRun';
import scoreCalculator = require('../../helper/scoreCalculator');
import auth = require('../../helper/authLevels');
import scoreSheetLinePDF2 = require('../../helper/scoreSheetPDFLine2');
import { ACCESSLEVELS } from '../../models/user';
import competitiondb = require('../../models/competition');
import initRunData = require('../../helper/initRunData');
import Decimal from 'decimal.js';
import access = require('../../helper/access');
import { lineMap } from '../../models/lineMap';


type LineReferences = RunReferences<PopulatedLineMap>;
type LineView = RunResponse<import('../../models/lineRun').LineRunData, PopulatedLineMap, 'score' | 'time' | 'LoPs' | 'raw_score' | 'multiplier' | 'rescueOrder' | 'nl' | 'exitBonus' | 'evacuationLevel' | 'kitLevel' | 'comment' | 'sign' | 'adjustment'>;

let socketIo: SocketServer | null = null;

export const connectSocketIo = function (io: SocketServer) {
  socketIo = io;
};

/**
 * @api {get} /runs/line/competition/:competitionId Get runs
 * @apiName GetRun
 * @apiGroup Run
 * @apiVersion 1.0.1
 *
 * @apiParam {Boolean} [populate] Whether to populate references with name
 *
 * @apiSuccess (200) {Object[]} -             Array of runs
 * @apiSuccess (200) {String}   -._id
 * @apiSuccess (200) {String}   -.competition
 * @apiSuccess (200) {String}   -.round
 * @apiSuccess (200) {String}   -.team
 * @apiSuccess (200) {String}   -.field
 * @apiSuccess (200) {String}   -.map
 * @apiSuccess (200) {Number}   -.score
 * @apiSuccess (200) {Object}   -.time
 * @apiSuccess (200) {Number}   -.time.minutes
 * @apiSuccess (200) {Number}   -.time.seconds
 * @apiSuccess (200) {Number}   -.status
 * @apiSuccess (200) {Number}   -.rescuedLiveVictims
 * @apiSuccess (200) {Number}   -.rescuedDeadVictims
 * @apiSuccess (200) {Object[]} -             Array of LoPs
 *
 * @apiError (400) {String} msg The error message
 */
publicRouter.get('/competition/:competitionId', access.anyone('shown as their status and the ranking settings let them be, by the handler'), function (req, res, next) {
  const competition = req.params.competitionId;
  const normalized = req.query.normalized;
  const minimum = req.query.minimum;

  if (!(typeof competition === 'string' && ObjectId.isValid(competition))) {
    return next();
  }

  let maxScoreCache: Record<string, number> = {};
  let query;
  if (req.query.ended == 'false') {
    query = lineRun.find({
      competition,
      status: { $lte: 1 },
    });
  } else {
    query = lineRun.find({
      competition,
    });
  }

  if (minimum) {
    query.select('competition round team field status started startTime sign');
  } else {
    query.select(
      'competition round team field map score raw_score multiplier time status started LoPs comment startTime sign rescueOrder nl group normalizationGroup exitBonus evacuationLevel kitLevel adjustment'
    );
  }

  query.populate([
    {
      path: 'competition',
      select: 'name leagues preparation',
    },
    {
      path: 'round',
      select: 'name',
    },
    {
      path: 'team',
      select: 'name league teamCode',
    },
    {
      path: 'field',
      select: 'name league',
    },
    {
      path: 'map',
      select: 'name',
    },
  ]);

  query.lean<LineView[]>().exec(async function (err: ApiError | null | undefined, dbRuns) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get runs',
      });
    } else if (dbRuns) {
      // Hide map and field from public
      dbRuns.map(run => {        
        switch(auth.authViewRun(req.user, {competition: run.competition, status: run.status, sign: run.sign!}, ACCESSLEVELS.NONE + 1, run.competition.preparation)) {
          case 0:
            delete run.map;
            delete run.field;
            delete run.score;
            delete run.time;
            delete run.LoPs;
            delete run.raw_score
            delete run.multiplier;
            delete run.rescueOrder;
            delete run.nl;
            delete run.exitBonus;
            delete run.evacuationLevel;
            delete run.kitLevel;
          case 2:
            delete run.comment;
            delete run.sign;
            delete run.adjustment;
          case 1:
            run.originalScore = run.score;
        }

        // Apply score adjustment
        if (run.adjustment != null) {
          run.score = new Decimal(run.score!).times((run.adjustment + 100) / 100).toNumber();
        }
      })

      // return normalized score
      if (!minimum && normalized && auth.authCompetition(
        req.user,
        competition,
        ACCESSLEVELS.ADMIN
      )) {
        dbRuns.map(run => {
          let rankingSettings = run.competition.leagues.find(r => r.league == run.team.league);
          if (competitiondb.NORMALIZED_RANKING_MODE.includes(rankingSettings!.mode)) {
            let maxScore = getMaxScoreWithCache(dbRuns, run.team.league, run.normalizationGroup, maxScoreCache);
            if (maxScore == 0) run.normalizedScore = 0;
            else run.normalizedScore = run.score! / maxScore;
          }
        });
      }
      res.status(200).send(dbRuns);
    }
  });
});

/** Whether anything of the run has been recorded: points, a tile scored, a LoP, a rescue (which
 *  scores only as a multiplier), a victim found or the exit bonus. */
function isRecorded(run: Partial<Pick<import("../../models/lineRun").LineRunData, "score" | "exitBonus" | "LoPs" | "rescueOrder" | "nl" | "tiles">>) {
  if ((run.score ?? 0) > 0 || run.exitBonus) return true;
  if ((run.LoPs || []).some((n) => n > 0)) return true;
  if ((run.rescueOrder || []).length) return true;
  const victims = [...((run.nl && run.nl.liveVictim) || []), ...((run.nl && run.nl.deadVictim) || [])];
  if (victims.some((v) => v.found || v.identified)) return true;
  return (run.tiles || []).some((tile) => (tile.scoredItems || []).some((item) => item.scored));
}

function getMaxScoreWithCache(runs: LineView[], league: string, normalizationGroup: string | undefined, cache: Record<string, number>) {
  if (cache[league+String(normalizationGroup)] != null) {
    return cache[league+String(normalizationGroup)];
  }
  cache[league+String(normalizationGroup)] = Math.max(...runs.filter(run => run.team.league == league && run.normalizationGroup == normalizationGroup)
    .map(run => run.score!));
  return cache[league+String(normalizationGroup)];
}

privateRouter.get(
  '/find/team_status/:competitionid/:teamid/:status',
  access.competition(ACCESSLEVELS.JUDGE, 'params.competitionid'), function (req, res, next) {
    const id = req.params.competitionid;
    const teamId = req.params.teamid;
    const { status } = req.params;
    if (!ObjectId.isValid(id)) {
      return next();
    }
    if (!ObjectId.isValid(teamId)) {
      return next();
    }
    const query = lineRun.find(
      {
        competition: id,
        team: teamId,
        status,
      },
      'competition round team field map score time started LoPs startTime rescueOrder nl'
    );
    query.populate([
      {
        path: 'competition',
        select: 'name',
      },
      {
        path: 'round',
        select: 'name',
      },
      {
        path: 'team',
        select: 'name league',
      },
      {
        path: 'field',
        select: 'name league',
      },
      {
        path: 'map',
        select: 'name',
      },
    ]);
    query.exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get runs',
        });
      } else {
        res.status(200).send(data);
      }
    });
  }
);

publicRouter.get(
  '/find/:competitionid/:field/:status',
  access.loggedIn('the runs of a field, for the signage displays'), function (req, res, next) {
    const id = req.params.competitionid;
    const field_id = req.params.field;
    const { status } = req.params;
    if (!ObjectId.isValid(id)) {
      return next();
    }
    if (!ObjectId.isValid(field_id)) {
      return next();
    }
    const query = lineRun.find(
      {
        competition: id,
        field: field_id,
        status,
      },
      'field team competition status startTime'
    ).sort('startTime');
    query.populate([{ path: 'team', select: 'name league teamCode' }]);
    query.exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get runs',
        });
      } else {
        res.status(200).send(data);
      }
    });
  }
);

/**
 * @api {get} /runs/line/:runid Get run
 * @apiName GetRun
 * @apiGroup Run
 * @apiVersion 1.0.0
 *
 * @apiParam {String} runid The run id
 *
 * @apiParam {Boolean} [populate] Whether to populate object references
 *
 * @apiSuccess (200) {String}       _id
 * @apiSuccess (200) {String}       competition
 * @apiSuccess (200) {String}       round
 * @apiSuccess (200) {String}       team
 * @apiSuccess (200) {String}       field
 * @apiSuccess (200) {String}       map
 *
 * @apiSuccess (200) {Object[]}     tiles
 * @apiSuccess (200) {Boolean}      tiles.isDropTile
 * @apiSuccess (200) {Object}       tiles.scoredItems
 * @apiSuccess (200) {Boolean}      tiles.scoredItems.obstacles
 * @apiSuccess (200) {Boolean}      tiles.scoredItems.speedbumps
 * @apiSuccess (200) {Boolean}      tiles.scoredItems.intersection
 * @apiSuccess (200) {Boolean}      tiles.scoredItems.gaps
 * @apiSuccess (200) {Boolean}      tiles.scoredItems.dropTile
 * @apiSuccess (200) {Number[]}     LoPs
 * @apiSuccess (200) {Number}       evacuationLevel
 * @apiSuccess (200) {Boolean}      exitBonus
 * @apiSuccess (200) {Number}       rescuedLiveVictims
 * @apiSuccess (200) {Number}       rescuedDeadVictims
 * @apiSuccess (200) {Number}       score
 * @apiSuccess (200) {Boolean}      showedUp
 * @apiSuccess (200) {Object}       time
 * @apiSuccess (200) {Number{0-8}}  time.minutes
 * @apiSuccess (200) {Number{0-59}} time.seconds
 *
 * @apiError (400) {String} err The error message
 * @apiError (400) {String} msg The error message
 */
publicRouter.get('/:runid', access.anyone('shown as their status and the ranking settings let them be, by the handler'), async function (req, res, next) {
  const id = req.params.runid;
  const normalized = req.query.normalized

  if (!ObjectId.isValid(id)) {
    return next();
  }

  lineRun.findById(id, '-__v').populate<Omit<LineReferences, 'map'>>([
    'round',
    { path: 'team', select: 'name league teamCode' },
    'field',
    { path: 'competition', select: 'name leagues preparation' }
  ]).exec(async function (err: ApiError | null | undefined, document) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        err: err.message,
        msg: 'Could not get run',
      });
    }
    if (document) {
      const rule = document.competition.leagues.find(r => r.league == document.team.league)!.rule!;
      // Hide map and field from public
      const authResult = auth.authViewRun(
        req.user,
        {competition: document.competition, status: document.status, sign: document.sign!},
        ACCESSLEVELS.NONE + 1,
        document.competition.preparation
      );
      if (authResult == 0) return res.status(401).send();

      // Init run data
      let initDbRun = await initRunData.initLine(document, rule);
      if (initDbRun != null) {
        document.tiles = initDbRun.tiles;
        document.LoPs = initDbRun.LoPs;
        document.nl = initDbRun.nl;
        try {
          await document.save();
        } catch (err) {
          logger.error(err);
          return res.status(400).send({
            err: err instanceof Error ? err.message : String(err),
            msg: 'Could not get run',
          });
        }
      }
      
      const dbRun = document.toObject<LineView>();
      if (authResult == 2) {
        delete dbRun.comment;
        delete dbRun.sign;
      }

      // return normalized value
      let rankingSettings = dbRun.competition.leagues.find(r => r.league == dbRun.team.league);
      if (!rankingSettings) {
        rankingSettings = {
          mode: competitiondb.SUM_OF_BEST_N_GAMES,
          disclose: false,
          num: 20
        }
      }
      if (normalized && competitiondb.NORMALIZED_RANKING_MODE.includes(rankingSettings!.mode)) {
        // disclose ranking enabled OR the user is ADMIN of the competition
        if (rankingSettings!.disclose || auth.authCompetition(
          req.user,
          dbRun.competition._id,
          ACCESSLEVELS.ADMIN
        )) {
          const scoreRuns = await lineRun.find({
            competition: dbRun.competition._id,
            normalizationGroup: dbRun.normalizationGroup
          }).populate<{team: LineReferences['team']}>({
            path: 'team',
            select: 'league'
          }).select("score").exec();
          const maxScore = Math.max(...scoreRuns.filter(run => run.team.league == dbRun.team.league).map(run => run.score!));
          if (maxScore == 0) dbRun.normalizedScore = 0;
          else dbRun.normalizedScore = dbRun.score! / maxScore;
        }
      }
      return res.status(200).send(dbRun);
    }
    return res.status(404).send({
      msg: 'Run not found',
    });
  });
});

adminRouter.put('/bulk', access.of(lineRun, 'body[]._id', ACCESSLEVELS.ADMIN), function (req, res) {
  const updates = req.body;
  const totalCount = updates.length;
  let processed = 0;
  let success = 0;

  for (let u of updates) {
    lineRun
    .findById(u._id)
    .populate(['competition'])
    .exec(function (err: ApiError | null | undefined, dbRun) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get run',
          err: err.message,
        });
      } else if (dbRun) {
        if (
          !auth.authCompetition(
            req.user,
            dbRun.competition._id,
            ACCESSLEVELS.ADMIN
          )
        ) {
          return res.status(401).send({
            msg: 'You have no authority to access this api!!',
          });
        }

        dbRun.adjustment = u.adjustment;
        
        dbRun.save(function (err: ApiError | null | undefined) {
          processed ++;
          if (err) {
            logger.error(err);
          } else {
            success++;
          }

          if (processed == totalCount) {
            if (totalCount == success) {
              return res.status(200).send({
                msg: `All success: ${totalCount}`
              });
            } else {
              return res.status(200).send({
                msg: `Partial success: ${success}/${totalCount}`
              });
            }
          }
        });
      }
    });
  }
});

/**
 * @api {put} /runs/line/:runid Update run
 * @apiName PutRun
 * @apiGroup Run
 * @apiVersion 1.0.0
 *
 * @apiParam {String} runid The run id

 * @apiParam {Object[]}     [tiles]
 * @apiParam {Boolean}      [tiles.isDropTile]
 * @apiParam {Object}       [tiles.scoredItems]
 * @apiParam {Boolean}      [tiles.scoredItems.obstacles]
 * @apiParam {Boolean}      [tiles.scoredItems.speedbumps]
 * @apiParam {Boolean}      [tiles.scoredItems.intersection]
 * @apiParam {Boolean}      [tiles.scoredItems.gaps]
 * @apiParam {Boolean}      [tiles.scoredItems.dropTile]
 * @apiParam {Number[]}     [LoPs]
 * @apiParam {Number=1,2}   [evacuationLevel]
 * @apiParam {Boolean}      [exitBonus]
 * @apiParam {Number}       [rescuedLiveVictims]
 * @apiParam {Number}       [rescuedDeadVictims]
 * @apiParam {Boolean}      [showedUp]
 * @apiParam {Object}       [time]
 * @apiParam {Number{0-8}}  [time.minutes]
 * @apiParam {Number{0-59}} [time.seconds]
 *
 * @apiSuccess (200) {String} msg   Success msg
 * @apiSuccess (200) {String} score The current score
 *
 * @apiError (400) {String} err The error message
 * @apiError (400) {String} msg The error message
 */
privateRouter.put('/:runid', access.of(lineRun, 'params.runid', ACCESSLEVELS.JUDGE), function (req, res, next) {
  const id = req.params.runid;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  let statusUpdate = false;
  const run = req.body;

  // Exclude fields that are not allowed to be publicly changed
  delete run._id;
  delete run.__v;
  delete run.map;
  delete run.competition;
  delete run.round;
  delete run.team;
  delete run.field;
  delete run.score;

  // Read, change and save the run, again if another request saved it in between
  const update = function (retries: number) {
    lineRun
      .findById(id)
      // .select("-_id -__v -competition -round -team -field -score")
      .populate<Pick<LineReferences, 'map'>>([
        {
          path: 'map',
          populate: {
            select: 'indexCount, victims',
            path: 'tiles.tileType',
          }
        }
      ])
      .populate<Pick<LineReferences, 'competition' | 'team'>>(['competition', 'team'])
      .exec(function (err: ApiError | null | undefined, dbRun) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get run',
            err: err.message,
          });
        } else if (dbRun) {
          if (
            !auth.authCompetition(
              req.user,
              dbRun.competition._id,
              ACCESSLEVELS.JUDGE
            )
          ) {
            return res.status(401).send({
              msg: 'You have no authority to access this api!!',
            });
          }
          if (run.tiles != null && run.tiles.constructor === Object) {
            // Handle dict as "sparse" array
            const { tiles } = run;
            run.tiles = [];
            Object.keys(tiles).forEach(function (key) {
              if (!isNaN(Number(key))) {
                run.tiles[key] = tiles[key];
              }
            });
          }

          if (run.LoPs != null && run.LoPs.length != dbRun.LoPs.length) {
            dbRun.LoPs.length = run.LoPs.length;
          }

          if (run.rescueOrder != null) {
            dbRun.rescueOrder = run.rescueOrder;
          }

          if (run.nl != null) {
            if (run.nl.liveVictim != null) {
              dbRun.nl!.liveVictim = run.nl.liveVictim ;
            }

            if (run.nl.deadVictim != null) {
              dbRun.nl!.deadVictim = run.nl.deadVictim ;
            }
          }

          if (run.status) {
            if (dbRun.status > run.status && dbRun.status != 6) delete run.status;
          }

          const prevStatus = dbRun.status;

          // Recursively updates properties in "dbObj" from "obj"


          err = copyProperties(run, dbRun);

          if (err) {
            logger.error(err);
            return res.status(400).send({
              err: err.message,
              msg: 'Could not save run',
            });
          }

          if (prevStatus != dbRun.status) statusUpdate = true;

          const cal = scoreCalculator.calculateScore(dbRun);
          if (!cal) {
            logger.error('Value Error');
            return res.status(202).send({
              msg: 'Try again later',
            });
          }

          dbRun.score = cal.score;
          dbRun.raw_score = cal.raw_score;
          dbRun.multiplier = cal.multiplier;

          // Started once anything of the run is recorded: until then, reading the run starts it
          // afresh for its map (initRunData.initLine), which would drop what was recorded
          if (!dbRun.started && isRecorded(dbRun)) dbRun.started = true;
          
          dbRun.save(function (err) {
            // Saved by another request since it was read (the judge page sends one at a time, but
            // two devices may not): read it again and apply this one over that
            if (err && err.name == 'VersionError' && retries > 0) {
              // After a moment, which varies so that requests that clashed do not clash again
              return setTimeout(update, 5 + Math.random() * 20, retries - 1);
            }
            if (err) {
              logger.error(err);
              return res.status(400).send({
                err: err.message,
                msg: 'Could not save run',
              });
            }
            if (socketIo != null) {
              socketIo.sockets.in('runs/line').emit('changed');
              socketIo.sockets
                .in(`runs/line/${dbRun.competition._id}`)
                .emit('changed');
              // Only that it changed: anyone may be in the room, the run is had as they may see it (GET)
              socketIo.sockets.in(`runs/${dbRun._id}`).emit('changed');
              socketIo.sockets
                .in(`fields/${dbRun.field}`)
                .emit('data', { newRun: dbRun._id });
              if (statusUpdate) {
                socketIo.sockets
                  .in(`runs/line/${dbRun.competition._id}/status`)
                  .emit('LChanged');
              }
            }
            return res.status(200).send({
              msg: 'Saved run',
              score: dbRun.score,
              raw_score: dbRun.raw_score,
              multiplier: dbRun.multiplier,
            });
          });
        }
      });
  };
  update(10);
});

adminRouter.get('/scoresheet2', access.competition(ACCESSLEVELS.ADMIN, ['query.competition', access.competitionsOf(lineRun, 'query.run')]), function (req, res, next) {
  const run = req.query.run || req.params.run;
  const competition = req.query.competition || req.params.competition;
  const field = req.query.field || req.params.field;
  const round = req.query.round || req.params.round;
  const startTime = req.query.startTime || req.params.startTime;
  const endTime = req.query.endTime || req.params.endTime;
  const offset = req.query.offset;

  if (!competition && !run && !round) {
    return next();
  }

  const queryObj: import('mongoose').FilterQuery<import('../../models/lineRun').LineRunData> = {};
  const sortObj: Record<string, 1 | -1> = {};
  if (typeof competition === 'string' && ObjectId.isValid(competition)) {
    queryObj.competition = new ObjectId(competition);
  }
  if (typeof field === 'string' && ObjectId.isValid(field)) {
    queryObj.field = new ObjectId(field);
  }
  if (typeof round === 'string' && ObjectId.isValid(round)) {
    queryObj.round = new ObjectId(round);
  }
  if (typeof run === 'string' && ObjectId.isValid(run)) {
    queryObj._id = new ObjectId(run);
  }

  sortObj.field = 1;
  sortObj.startTime = 1; // sorting by field has the highest priority, followed by time

  if (startTime && endTime) {
    queryObj.startTime = { $gte: parseInt(String(startTime)), $lte: parseInt(String(endTime)) };
  } else if (startTime) {
    queryObj.startTime = { $gte: parseInt(String(startTime)) };
  } else if (endTime) {
    queryObj.startTime = { $lte: parseInt(String(endTime)) };
  }

  const query = lineRun.find(queryObj).sort(sortObj);

  query.select('competition round team field map startTime');
  query.populate([
    {
      path: 'competition',
      select: 'name rule logo leagues',
    },
    {
      path: 'round',
      select: 'name',
    },
    {
      path: 'team',
      select: 'name league teamCode',
    },
    {
      path: 'field',
      select: 'name',
    },
    {
      path: 'map',
      select:
        'name height width length numberOfDropTiles finished startTile tiles indexCount victims EvacuationAreaLoPIndex',
      populate: {
        path: 'tiles.tileType',
      },
    },
  ]);

  query.lean<(import('../../helper/renderTypes').LinePrintRun & {startTime: number})[]>().exec(async function (err: ApiError | null | undefined, dbRuns) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get runs',
      });
    } else if (dbRuns) {
      dbRuns.map(run => {
        run.startTime += parseInt(String(offset))*60*1000;
      })
      await scoreSheetLinePDF2.generateScoreSheet(res, dbRuns);
    }
  });
});

/**
 * @api {delete} /runs/line/:runid Delete run
 * @apiName DeleteRun
 * @apiGroup Run
 * @apiVersion 1.0.0
 *
 * @apiParam {String} runid The run id
 *
 * @apiSuccess (200) {String} msg Success msg
 *
 * @apiError (400) {String} err The error message
 */
/**
 * @api {delete} /runs/line/:runids Delete run
 * @apiName DeleteRun
 * @apiGroup Run
 * @apiVersion 1.1.0
 *
 * @apiParam {String} runids The run ids
 *
 * @apiSuccess (200) {String} msg Success msg
 *
 * @apiError (400) {String} err The error message
 */
adminRouter.delete('/:runids', access.of(lineRun, 'params.runids', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const ids = req.params.runids.split(',');
  if (!ObjectId.isValid(ids[0])) {
    return next();
  }
  lineRun
    .findById(ids[0])
    .select('competition')
    .exec(function (err: ApiError | null | undefined, dbRun) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get run',
          err: err.message,
        });
      } else if (dbRun) {
        if (
          !auth.authCompetition(req.user, dbRun.competition, ACCESSLEVELS.ADMIN)
        ) {
          return res.status(401).send({
            msg: 'You have no authority to access this api',
          });
        }
      } else {
        return res.status(404).send({
          msg: 'Run not found',
        });
      }
      lineRun.deleteMany(
        {
          _id: { $in: ids },
          competition: dbRun.competition,
        },
        function (err) {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not remove run',
              err: err.message,
            });
          } else {
            res.status(200).send({
              msg: 'Run has been removed!',
            });
          }
        }
      );
    });
});

/**
 * @api {post} /runs/line Create new run
 * @apiName PostRun
 * @apiGroup Run
 * @apiVersion 1.0.0
 *
 * @apiParam {String} competition The competition id
 * @apiParam {String} round       The round id
 * @apiParam {String} team        The team id
 * @apiParam {String} field       The field id
 * @apiParam {String} map         The map id
 * @apiParam {String} normalizationGroup         The normalization group id
 *
 * @apiSuccess (200) {String} msg Success msg
 * @apiSuccess (200) {String} id  The new run id
 *
 * @apiError (400) {String} err The error message
 */
adminRouter.post('/', access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), access.of(competitiondb.team, 'body.team', ACCESSLEVELS.ADMIN), access.of(competitiondb.round, 'body.round', ACCESSLEVELS.ADMIN), access.of(competitiondb.field, 'body.field', ACCESSLEVELS.ADMIN), access.of(lineMap, 'body.map', ACCESSLEVELS.ADMIN), function (req, res) {
  const run = req.body;

  if (!auth.authCompetition(req.user, run.competition, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  new lineRun({
    competition: run.competition,
    round: run.round,
    team: run.team,
    field: run.field,
    map: run.map,
    startTime: run.startTime,
    group: run.group,
    normalizationGroup: run.normalizationGroup
  }).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Error saving run in db',
        err: err.message,
      });
    }
    res.location(`/api/runs/${data._id}`);
    return res.status(201).send({
      err: 'New run has been saved',
      id: data._id,
    });
  });
});

privateRouter.post('/pre_recorded', access.of(competitiondb.team, 'body.team', ACCESSLEVELS.JUDGE), function (req, res) {
  const data = req.body;
  competitiondb.team
  .findById(data.team)
  .select('competition document.token league')
  .exec(function (err: ApiError | null | undefined, dbTeam) {
    if (err || dbTeam == null) {
      if (!err) err = { message: 'No team found' };
      res.status(400).send({
        msg: 'Could not get team',
        err: err.message,
      });
    } else if (dbTeam) {
      if (auth.authCompetition(req.user, dbTeam.competition, ACCESSLEVELS.JUDGE)) {
        competitiondb.competition
        .findById(dbTeam.competition)
        .select('documents')
        .exec(function (err: ApiError | null | undefined, dbReview) {
          if (err || !dbReview) return res.status(400).send({msg: 'Could not get competition'});
          let review = dbReview.documents!.leagues.filter(l=>l.league == dbTeam.league)[0].review;
          for(let b of review){
            let q = b.questions.filter(q=>String((q as typeof q & {_id: Types.ObjectId})._id) == data.questionId && q.type=="run");
            if(q.length > 0){
              const question = q[0];
              //Data check
              let err = false
              for(let r of data.runs){
                r.team = dbTeam._id;
                r.competition = dbTeam.competition;
                if(!question.runReview!.round.includes(r.round)){
                  err = true;
                  break;
                }
                if(!question.runReview!.map.includes(r.map)){
                  err = true;
                  break;
                }
              }
              if(err){
                return res.status(400).send({
                  err: 'Data validation error'
                });
              }else{
                lineRun.insertMany(data.runs).then(function(){
                  return res.status(201).send({
                    err: 'New run has been saved',
                    id: data._id,
                  });
                }).catch(function(err){
                  return res.status(400).send({
                    msg: 'Error saving run in db',
                    err: err.message,
                  });
                });
              }
            }
          }
        });
      } else {
        return res.status(400).send({
          msg: 'Error saving run in db',
          err: undefined,
        });
      }
    }
  });
});

publicRouter.all('*', function (req, res, next) {
  next();
});
privateRouter.all('*', function (req, res, next) {
  next();
});

export { publicRouter as public };

export { privateRouter as private };

export { adminRouter as admin };
