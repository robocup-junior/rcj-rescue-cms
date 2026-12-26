import type { RunReferences, RunResponse, PopulatedMazeMap } from '../../shared/runTypes';
import { copyMazeProperties as copyProperties } from '../../helper/copyProperties';
import type { Server as SocketServer } from 'socket.io';
import type { ApiError } from '../../shared/apiTypes';
import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import { mazeRun } from '../../models/mazeRun';
import scoreCalculator = require('../../helper/scoreCalculator');
import scoreSheetPDF2 = require('../../helper/scoreSheetPDFMaze2');
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import competitiondb = require('../../models/competition');
import { VICTIMS } from '../../models/mazeMap';
import Decimal from 'decimal.js';
import access = require('../../helper/access');
import { mazeMap } from '../../models/mazeMap';


type MazePrintMap = Omit<import('../../helper/renderTypes').MazeRenderMap, 'dice'> & {_id: Types.ObjectId; dice: MazePrintMap[]};
type MazeReferences = RunReferences<PopulatedMazeMap>;
type MazeView = RunResponse<import('../../models/mazeRun').MazeRunData, PopulatedMazeMap, 'score' | 'time' | 'LoPs' | 'exitBonus' | 'foundVictims' | 'misidentification' | 'comment' | 'sign' | 'adjustment'>;

let socketIo: SocketServer | null = null;

export const connectSocketIo = function (io: SocketServer) {
  socketIo = io;
};

/**
 * @api {get} /runs/maze/competition/:competitionId
 * @apiName GetRun
 * @apiGroup Run
 * @apiVersion 1.0.0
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
 *
 * @apiError (400) {String} msg The error message
 */
publicRouter.get('/competition/:competitionId', access.anyone('shown as their status and the ranking settings let them be, by the handler'), function (req, res, next) {
  const competition = req.params.competitionId;
  const normalized = req.query.normalized;

  if (!(typeof competition === 'string' && ObjectId.isValid(competition))) {
    return next();
  }

  let maxScoreCache: Record<string, number> = {};
  let query;
  if (req.query.ended == 'false') {
    query = mazeRun.find({
      competition,
      status: {
        $lte: 1,
      },
    });
  } else {
    query = mazeRun.find({
      competition,
    });
  }

  if (req.query.minimum && !normalized) {
    query.select('competition round team field status started startTime sign');
  } else {
    query.select(
      'competition round team field map score time status started comment startTime sign LoPs exitBonus foundVictims misidentification normalizationGroup adjustment'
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

  query.lean<MazeView[]>().exec(function (err: ApiError | null | undefined, dbRuns) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get runs',
        err: err.message,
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
            delete run.exitBonus;
            delete run.foundVictims;
            delete run.misidentification;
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

        if (run.foundVictims) run.foundVictims = run.foundVictims.sort((a,b) => VICTIMS.indexOf(a.type!) - VICTIMS.indexOf(b.type!));
      })

      // return normalized score
      if (normalized && auth.authCompetition(
        req.user,
        competition,
        ACCESSLEVELS.ADMIN
      )) {
        dbRuns.map(run => {
          let rankingSettings: { mode: string } | undefined = run.competition.leagues.find(r => r.league == run.team.league);
          if (!rankingSettings) {
            rankingSettings = {
              mode: competitiondb.SUM_OF_BEST_N_GAMES
            };
          }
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

function getMaxScoreWithCache(runs: MazeView[], league: string, normalizationGroup: string | undefined, cache: Record<string, number>) {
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
    const query = mazeRun.find(
      {
        competition: id,
        team: teamId,
        status,
      },
      'competition round team field map score time status startTime LoPs exitBonus foundVictims'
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
    const query = mazeRun.find(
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
 * @api {get} /runs/maze/:runid Get run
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
publicRouter.get('/:runid', access.anyone('shown as their status and the ranking settings let them be, by the handler'), function (req, res, next) {
  const id = req.params.runid;
  const normalized = req.query.normalized

  if (!ObjectId.isValid(id)) {
    return next();
  }

  mazeRun.findById(id, '-__v').populate<Omit<MazeReferences, 'map'>>([
      'round',
      { path: 'team', select: 'name league teamCode' },
      'field',
      { path: 'competition', select: 'name leagues preparation' }
    ]).exec(async function (err: ApiError | null | undefined, document) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Could not get run',
        err: err.message,
      });
    }
    if (!document) {
      return res.status(404).send({
        msg: 'Run not found',
      });
    }
    // Hide map and field from public
    const authResult = auth.authViewRun(req.user, {competition: document.competition, status: document.status, sign: document.sign!}, ACCESSLEVELS.VIEW, document.competition.preparation);
    if (authResult == 0) {
      return res.status(401).send({
        msg: 'You have no authority to access this api!!',
      });
    }

    const dbRun = document.toObject<MazeView>();
    if (authResult == 2) {
      delete dbRun.comment;
      delete dbRun.sign;
    }

    // return normalized value
    let rankingSettings = dbRun.competition.leagues.find(r => r.league == dbRun.team.league);
    if (normalized && competitiondb.NORMALIZED_RANKING_MODE.includes(rankingSettings!.mode)) {
      // disclose runking enabled OR the user is ADMIN of the competition
      if (rankingSettings!.disclose || auth.authCompetition(
        req.user,
        dbRun.competition._id,
        ACCESSLEVELS.ADMIN
      )) {
        const scoreRuns = await mazeRun.find({
          competition: dbRun.competition._id,
          normalizationGroup: dbRun.normalizationGroup
        }).populate<{team: MazeReferences['team']}>({
          path: 'team',
          select: 'league'
        }).select("score").exec();
        const maxScore = Math.max(...scoreRuns.filter(run => run.team.league == dbRun.team.league).map(run => run.score!));
        if (maxScore == 0) dbRun.normalizedScore = 0;
        else dbRun.normalizedScore = dbRun.score! / maxScore;
      }
    }
    return res.status(200).send(dbRun);
  });
});

adminRouter.put('/bulk', access.of(mazeRun, 'body[]._id', ACCESSLEVELS.ADMIN), function (req, res) {
  const updates = req.body;
  const totalCount = updates.length;
  let processed = 0;
  let success = 0;

  for (let u of updates) {
    mazeRun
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
 * @api {put} /runs/maze/:runid Update run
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
privateRouter.put('/:runid', access.of(mazeRun, 'params.runid', ACCESSLEVELS.JUDGE), function (req, res, next) {
  const id = req.params.runid;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  const run = req.body;

  let statusUpdate = false;
  // Exclude fields that are not allowed to be publicly changed
  delete run._id;
  delete run.__v;
  delete run.map;
  delete run.competition;
  delete run.round;
  delete run.team;
  delete run.field;
  delete run.score;

  // Read, change and save the run, again if another request saved it in between. Each time from
  // the request as it came, since applying it takes parts of it away
  const body = JSON.stringify(run);
  const update = function (retries: number) {
    const run = JSON.parse(body);
    mazeRun
      .findById(id)
      .populate<Pick<MazeReferences, 'map' | 'competition' | 'team'>>(['map', 'competition', 'team'])
      .exec(function (err: ApiError | null | undefined, dbRun) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get run',
            err: err.message,
          });
        } else {
          if (!dbRun)
            return res.status(400).send({
              msg: 'Could not get run',
            });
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

          // Recursively updates properties in "dbObj" from "obj"


          for (const i in run.tiles) {
            if (run.tiles.hasOwnProperty(i)) {
              const tile = run.tiles[i];
              delete tile.processing;

              if (isNaN(Number(i))) {
                const coords = i.split(',');
                tile.x = Number(coords[0]);
                tile.y = Number(coords[1]);
                tile.z = Number(coords[2]);
              }

              let existing = false;
              for (let j = 0; j < dbRun.tiles.length; j++) {
                const dbTile = dbRun.tiles[j];
                // logger.debug(tile)
                // logger.debug(dbTile)
                if (
                  tile.x == dbTile.x &&
                  tile.y == dbTile.y &&
                  tile.z == dbTile.z
                ) {
                  existing = true;
                  err = copyProperties(tile, dbTile);
                  dbRun.markModified('tiles');
                  if (err) {
                    logger.error(err);
                    return res.status(400).send({
                      err: err.message,
                      msg: 'Could not save run',
                    });
                  }
                  break;
                }
              }
              if (!existing) {
                dbRun.tiles.push(tile);
                dbRun.markModified('tiles');
              }
            }
          }

          delete run.tiles;

          if (run.status) {
            if (dbRun.status > run.status) delete run.status;
          }

          const prevStatus = dbRun.status;

          err = copyProperties(run, dbRun);
          if (err) {
            logger.error(err);
            return res.status(400).send({
              err: err.message,
              msg: 'Could not save run',
            });
          }

          if (prevStatus != dbRun.status) statusUpdate = true;

          let retScoreCals = scoreCalculator.calculateScore(dbRun as typeof dbRun & import("../../helper/scoringTypes").MazeScoreRun);

          if (!retScoreCals) {
            logger.error('Value Error');
            return res.status(202).send({
              msg: 'Try again later',
            });
          }

          dbRun.score = retScoreCals.score;
          dbRun.set('foundVictims', retScoreCals.victims);
          if (retScoreCals.kits) dbRun.distKits = retScoreCals.kits;

          if (
            dbRun.score > 0 ||
            dbRun.time!.minutes != 0 ||
            dbRun.time!.seconds != 0 ||
            dbRun.status >= 2
          ) {
            dbRun.started = true;
          } else {
            dbRun.started = false;
          }

          // Only if no other request saved it since it was read. Mongoose checks the version for
          // most changes, but not for a tile only added to the run: saves made together would add
          // the same tile once each
          dbRun.increment();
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
              delete dbRun.sign;
              socketIo.sockets
                .in(`runs/maze/${dbRun.competition._id}`)
                .emit('changed');
              // Only that it changed: anyone may be in the room, the run is had as they may see it (GET)
              socketIo.sockets.in(`runs/${dbRun._id}`).emit('changed');
              if (statusUpdate) {
                socketIo.sockets
                  .in(`runs/maze/${dbRun.competition._id}/status`)
                  .emit('MChanged');
              }
            }
            return res.status(200).send({
              msg: 'Saved run',
              score: dbRun.score,
            });
          });
        }
      });
  };
  update(10);
});

adminRouter.get('/scoresheet2', access.competition(ACCESSLEVELS.ADMIN, ['query.competition', access.competitionsOf(mazeRun, 'query.run')]), function (req, res, next) {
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

  const queryObj: import('mongoose').FilterQuery<import('../../models/mazeRun').MazeRunData> = {};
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

  const query = mazeRun.find(queryObj).sort(sortObj);

  query.select('competition round team field map startTime tiles diceNumber');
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
      select: 'name teamCode league',
    },
    {
      path: 'field',
      select: 'name',
    },
    {
      path: 'map',
      select: 'name height width length startTile cells dice',
      populate: {
        path: 'dice',
      },
    },
  ]);

  query.lean<(Omit<import('../../helper/renderTypes').MazePrintRun, 'map'> & {startTime: number; tiles: unknown[]; map: MazePrintMap})[]>().exec(async function (err: ApiError | null | undefined, dbRuns) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get runs',
      });
    } else if (dbRuns) {
      dbRuns.map(run => {
        run.startTime += parseInt(String(offset))*60*1000;
      })
      for (let i = 0; i < dbRuns.length; i++) {
        if (dbRuns[i].tiles.length === 0 && !dbRuns[i].diceNumber && dbRuns[i].map.dice.length > 0) {
          const randomMapIndex = Math.floor(
            Math.random() * dbRuns[i].map.dice.length
          );
          dbRuns[i].map = dbRuns[i].map.dice[randomMapIndex];
          dbRuns[i].diceNumber = randomMapIndex + 1;
        }
      }
      await scoreSheetPDF2.generateScoreSheet(res, dbRuns);
      for (let i = 0; i < dbRuns.length; i++) {
        mazeRun.findById(dbRuns[i]._id, (err: ApiError | null, run: import("../../models/mazeRun").MazeRunDocument | null) => {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not get run',
              err: err.message,
            });
          } else {
            if (!run) return;
            run.set('map', dbRuns[i].map);
            run.diceNumber = dbRuns[i].diceNumber!;
            run.save((err: ApiError | null) => {
              if (err) {
                logger.error(err);
                res.status(400).send({
                  msg: 'Error saving positiondata of run in db',
                  err: err.message,
                });
              }
            });
          }
        });
      }
    }
  });
});

privateRouter.put('/map/:runid', access.of(mazeRun, 'params.runid', ACCESSLEVELS.JUDGE), function (req, res, next) {
  const id = req.params.runid;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  const run = req.body;

  // Exclude fields that are not allowed to be publicly changed
  delete run._id;
  delete run.__v;
  delete run.competition;
  delete run.round;
  delete run.team;
  delete run.field;
  delete run.score;
  delete run.tiles;
  delete run.LoPs;
  delete run.evacuationLevel;
  delete run.exitBonus;
  delete run.rescuedLiveVictims;
  delete run.rescuedDeadVictims;
  delete run.showedUp;
  delete run.time;

  // logger.debug(run)

  mazeRun.findById(id).exec(function (err: ApiError | null | undefined, dbRun) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get run',
        err: err.message,
      });
    } else {
      if (!dbRun) return next();
      if (
        !auth.authCompetition(req.user, dbRun!.competition, ACCESSLEVELS.JUDGE)
      ) {
        return res.status(401).send({
          msg: 'You have no authority to access this api!!',
        });
      }

      dbRun.map = run.map;
      dbRun.diceNumber = run.diceNumber;

      dbRun.save(function (err) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            err: err.message,
            msg: 'Could not save run',
          });
        }
        if (socketIo != null) {
          socketIo.sockets.in(`runs/map/${dbRun._id}`).emit('mapChange', {
            newMap: dbRun.map,
          });
        }
        return res.status(200).send({
          msg: 'Saved run',
          map: dbRun.map,
        });
      });
    }
  });
});

/**
 * @api {delete} /runs/maze/:runids Delete run
 * @apiName DeleteRuns
 * @apiGroup Run
 * @apiVersion 1.1.0
 *
 * @apiParam {String} runids The run ids
 *
 * @apiSuccess (200) {String} msg Success msg
 *
 * @apiError (400) {String} err The error message
 */
adminRouter.delete('/:runids', access.of(mazeRun, 'params.runids', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const ids = req.params.runids.split(',');
  if (!ObjectId.isValid(ids[0])) {
    return next();
  }
  mazeRun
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
      mazeRun.deleteMany(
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
 * @api {post} /runs/maze Create new run
 * @apiName PostRun
 * @apiGroup Run
 * @apiVersion 1.0.0
 *
 * @apiParam {String} competition The competition id
 * @apiParam {String} round       The round id
 * @apiParam {String} team        The team id
 * @apiParam {String} field       The field id
 * @apiParam {String} map         The map id
 *
 * @apiSuccess (200) {String} msg Success msg
 * @apiSuccess (200) {String} id  The new run id
 *
 * @apiError (400) {String} err The error message
 */
adminRouter.post('/', access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), access.of(competitiondb.team, 'body.team', ACCESSLEVELS.ADMIN), access.of(competitiondb.round, 'body.round', ACCESSLEVELS.ADMIN), access.of(competitiondb.field, 'body.field', ACCESSLEVELS.ADMIN), access.of(mazeMap, 'body.map', ACCESSLEVELS.ADMIN), function (req, res) {
  const run = req.body;

  if (!auth.authCompetition(req.user, run.competition, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }
  let regist: Partial<import("../../models/mazeRun").MazeRunData>;
  if (run.team) {
    regist = {
      competition: run.competition,
      round: run.round,
      team: run.team,
      field: run.field,
      map: run.map,
      startTime: run.startTime,
      normalizationGroup: run.normalizationGroup
    };
  } else {
    regist = {
      competition: run.competition,
      round: run.round,
      group: run.group,
      field: run.field,
      map: run.map,
      startTime: run.startTime,
      normalizationGroup: run.normalizationGroup
    };
  }
  new mazeRun(regist).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Error saving run in db',
        err: err.message,
      });
    }
    res.location(`/api/runs/${data._id}`);
    return res.status(201).send({
      msg: 'New run has been saved',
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
                mazeRun.insertMany(data.runs).then(function(){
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
