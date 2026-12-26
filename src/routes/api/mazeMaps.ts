import { copyProperties } from '../../helper/copyProperties';
import type { MazeRenderMap, MazeRenderCell } from '../../helper/renderTypes';
import type { CompetitionData } from '../../models/competition';
import type { ApiError } from '../../shared/apiTypes';
import express = require('express');
import archiver = require('archiver');
import fs = require('fs');
import path = require('path');


type MazeExportMap = MazeRenderMap & {competition?: {_id: Types.ObjectId; name: string}};

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { mazeRun } from '../../models/mazeRun';
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import { mazeMap } from '../../models/mazeMap';
import scoreCalculator = require('../../helper/scoreCalculator');
import mazeMapPDF = require('../../helper/mazeMapPDF');
import scoreSheetPDFMaze2 = require('../../helper/scoreSheetPDFMaze2');
import mazeSSR = require('../../helper/mazeSSR');
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import access = require('../../helper/access');
import workLimits = require('../../helper/workLimits');

publicRouter.get('/', access.competition(ACCESSLEVELS.VIEW, 'query.competition'), getMazeMaps);
publicRouter.get('/image/:mapid', access.of(mazeMap, 'params.mapid', ACCESSLEVELS.VIEW, { orIf: access.mapOfRunShown(mazeRun, 'params.mapid') }), getMapImage);
publicRouter.post('/scoresheet', access.anyone('made of the map the request gives'), workLimits.makingFiles, handlePublicScoreSheet);
publicRouter.post('/competition-targets-pdf', access.anyone('made of the map the request gives'), workLimits.makingFiles, handlePublicCompetitionTargets);
publicRouter.post('/map-image-pdf', access.anyone('made of the map the request gives'), workLimits.makingFiles, handlePublicMapImagePDF);
publicRouter.post('/map-image-png', access.anyone('made of the map the request gives'), workLimits.makingFiles, handlePublicMapImagePNG);

adminRouter.get('/export', access.competition(ACCESSLEVELS.ADMIN, ['query.competition', access.competitionsOf(mazeMap, 'query.ids')]), handleExport);

function getMazeMaps(req: express.Request, res: express.Response) {
  const competition = req.query.competition || req.params.competition;
  const league = req.params.league;

  let query;
  if (typeof competition === 'string') {
    query = mazeMap.find({
      competition,
    });
  } else if (Array.isArray(competition)) {
    query = mazeMap.find({
      competition: {
        $in: competition.filter((id) => typeof id === 'string' && ObjectId.isValid(id)),
      },
    });
  } else {
    query = mazeMap.find({});
  }

  query.select('competition name parent league');

  query.lean().exec(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Could not get maps',
        err: err.message,
      });
    }
    if (league) data = data.filter((m) => m.league == league);
    return res.status(200).send(data);
  });
}
export { getMazeMaps };

adminRouter.post('/', access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), function (req, res) {
  const map = req.body;
  if (typeof (map) != "object") {
    res.status(400).send("Bad request");
    return;
  }
  if (!auth.authCompetition(req.user, map.competition, ACCESSLEVELS.ADMIN)) return res.status(401).send(auth.NO_AUTHORITY);

  const cells = [];
  for (const i in map.cells) {
    if (map.cells.hasOwnProperty(i)) {
      const cell = map.cells[i];

      if (isNaN(Number(i))) {
        const coords = i.split(',');
        cell.x = coords[0];
        cell.y = coords[1];
        cell.z = coords[2];
      }

      let tile: MazeRenderCell['tile'] | null = null;
      if (cell.tile != null) {
        tile = {
          checkpoint: cell.tile.checkpoint,
          speedbump: cell.tile.speedbump,
          black: cell.tile.black,
          blue: cell.tile.blue,
          red: cell.tile.red,
          ramp: cell.tile.ramp,
          steps: cell.tile.steps,
          reachable: cell.tile.reachable,
          changeFloorTo: cell.tile.changeFloorTo,
        };

        if (cell.tile.victims != null) {
          tile.victims = {
            top: cell.tile.victims.top,
            right: cell.tile.victims.right,
            bottom: cell.tile.victims.bottom,
            left: cell.tile.victims.left,
            floor: cell.tile.victims.floor
          };
        }

        if (cell.tile.cognitiveTargets != null) {
          tile.cognitiveTargets = {
            top: cell.tile.cognitiveTargets.top,
            right: cell.tile.cognitiveTargets.right,
            bottom: cell.tile.cognitiveTargets.bottom,
            left: cell.tile.cognitiveTargets.left
          };
        }
      }

      cells.push({
        x: cell.x,
        y: cell.y,
        z: cell.z,
        isTile: cell.isTile,
        isWall: cell.isWall,
        isLinear: cell.isLinear,
        halfWall: cell.halfWall,
        ignoreWall: cell.ignoreWall,
        virtualWall: cell.virtualWall,
        tile,
      });
    }
  }

  // logger.debug(tiles)

  const newMap = new mazeMap({
    competition: map.competition,
    parent: map.parent,
    dice: map.dice,
    name: map.name,
    height: map.height,
    width: map.width,
    length: map.length,
    duration: map.duration,
    leagueType: map.leagueType,
    cells,
    startTile: {
      x: map.startTile.x,
      y: map.startTile.y,
      z: map.startTile.z,
    },
    finished: map.finished,
    league: map.league
  });

  // logger.debug(newMap)

  newMap.save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Error saving map',
        err: err.message,
      });
    } else {
      res.location(`/api/maps/maze/${data._id}`);
      res.status(201).send({
        msg: 'New map has been saved',
        id: data._id,
      });
    }
  });
});

publicRouter.get('/:map', access.of(mazeMap, 'params.map', ACCESSLEVELS.VIEW, { orIf: access.mapOfRunShown(mazeRun, 'params.map') }), function (req, res, next) {
  const id = req.params.map;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  const query = mazeMap.findById(id);

  query.select('-cells._id -cells.tile._id');

  query.lean().exec(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get map',
        err: err.message,
      });
    } else {
      res.status(200).send(data);
    }
  });
});

adminRouter.get('/:map/maxScore', access.of(mazeMap, 'params.map', ACCESSLEVELS.ADMIN), async function (req, res, next) {
  const id = req.params.map;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  mazeMap.findById(id).populate<{competition: CompetitionData}>([
    {
      path: 'competition',
      select: 'leagues'
    },
  ]).lean<Omit<import('../../models/mazeMap').MazeMapData, 'competition' | 'cells'> & {competition: CompetitionData; cells: import('../../helper/scoringTypes').MazeScoreRun['map']['cells']}>().exec(async function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get map',
        err: err.message,
      });
    } else if (!data) {
      res.status(404).send({
        msg: 'Map not found',
      });
    } else {
      let tiles = data.cells.filter(c => c.isTile && c.tile!.reachable).map(c => Object({
        x: c.x,
        y: c.y,
        z: c.z,
        scoredItems: {
          speedbump: true,
          checkpoint: true,
          ramp: true,
          steps: true,
          victims: {
            top: true,
            right: true,
            left: true,
            bottom: true,
            floor: true
          },
          rescueKits: {
            top: 2,
            right: 2,
            bottom: 2,
            left: 2,
            floor: 2
          }
        }
      }));

      res.status(200).send(
        scoreCalculator.calculateScore({
          competition: data.competition,
          team: {
            league: data.league
          },
          map: data,
          tiles: tiles,
          LoPs: 0,
          exitBonus: true,
          misidentification: 0
        })
      );
    }
  });
});

// Recursively updates properties in "dbObj" from "obj"


adminRouter.put('/:map', access.of(mazeMap, 'params.map', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const id = req.params.map;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  const map = req.body;
  if (map.dice) {
    for (let i = 0; i < map.dice.length; i++) {
      map.dice[i] = new ObjectId(map.dice[i]);
    }
  }

  // Exclude fields that are not allowed to be publicly changed
  delete map._id;
  delete map.__v;
  delete map.competition;

  mazeMap.findById(id, function (err: ApiError | null | undefined, dbMap: import("../../models/mazeMap").MazeMapDocument | null) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Could not get map',
        err: err.message,
      });
    }
    if (!dbMap) {
      return res.status(400).send({
        msg: 'Could not get map',
      });
    }

    const cells = [];
    for (const i in map.cells) {
      if (map.cells.hasOwnProperty(i)) {
        const cell = map.cells[i];
        if (isNaN(Number(i))) {
          const coords = i.split(',');
          cell.x = coords[0];
          cell.y = coords[1];
          cell.z = coords[2];
        }
        cells.push(cell);
      }
    }
    map.cells = cells;

    // logger.debug(map)
    dbMap.cells = [];
    err = copyProperties(map, dbMap);
    if (map.dice != undefined) dbMap.dice = map.dice

    if (err) {
      logger.error(err);
      return res.status(400).send({
        err: err.message,
        msg: 'Could not save map',
      });
    }

    mazeRun
      .findOne({
        map: id,
        started: true,
      })
      .lean()
      .exec(function (err: ApiError | null | undefined, dbRun: {_id: Types.ObjectId} | null) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get run',
            err: err.message,
          });
        }
        if (dbRun) {
          err = new Error(`Run ${dbRun._id} already started on map`);
          logger.error(err);
          return res.status(400).send({
            msg: 'Run already started on map!',
            err: err.message,
          });
        }
        dbMap.save(function (err: ApiError | null | undefined) {
          if (err) {
            logger.error(err);
            return res.status(400).send({
              msg: 'Could not save map',
              err: err.message,
            });
          }
          return res.status(200).send({
            msg: 'Saved!',
          });
        });
      });
  });
});

adminRouter.delete('/:map', access.of(mazeMap, 'params.map', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const id = req.params.map;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  mazeRun.findOne(
    {
      map: id,
      started: true,
    },
    function (err: ApiError | null | undefined, dbRun: {_id: Types.ObjectId} | null) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove map',
          err: err.message,
        });
      } else if (dbRun) {
        const err = new Error("Can't remove map with started run connected!");
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove map',
          err: err.message,
        });
      } else {
        mazeRun.deleteMany(
          {
            map: id,
          },
          function (err) {
            if (err) {
              logger.error(err);
            } else {
              mazeMap.deleteOne(
                {
                  _id: id,
                },
                function (err) {
                  if (err) {
                    logger.error(err);
                    res.status(400).send({
                      msg: 'Could not remove map',
                      err: err.message,
                    });
                  } else {
                    res.status(200).send({
                      msg: 'Map has been removed!',
                    });
                  }
                }
              );
            }
          }
        );
      }
    }
  );
});

adminRouter.get('/name/:competitionid/:name', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionid'), function (req, res, next) {
  const { name } = req.params;
  const id = req.params.competitionid;
  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) return res.status(401).send(auth.NO_AUTHORITY);

  mazeMap
    .find(
      {
        competition: id,
        name,
      },
      function (err: ApiError | null | undefined, data: import('../../models/mazeMap').MazeMapDocument[]) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get teams',
          });
        } else {
          res.status(200).send(data);
        }
      }
    )
    .select('_id');
});




async function handlePublicScoreSheet(req: express.Request, res: express.Response, next: express.NextFunction) {
  const map = req.body;
  if (!map || !map.cells) {
    return res.status(400).send({
      msg: 'Invalid map data',
    });
  }

  // Convert cells from object map to array if necessary
  if (!Array.isArray(map.cells)) {
    const cells = [];
    for (const i in map.cells) {
      if (map.cells.hasOwnProperty(i)) {
        const cell = map.cells[i];
        if (isNaN(Number(i))) {
          const coords = i.split(',');
          cell.x = parseInt(coords[0]);
          cell.y = parseInt(coords[1]);
          cell.z = parseInt(coords[2]);
        }
        cells.push(cell);
      }
    }
    map.cells = cells;
  }

  const rule = req.body.rule || '2026';
  await scoreSheetPDFMaze2.generateScoreSheetFromMap(res, map, rule);
}

function handlePublicCompetitionTargets(req: express.Request, res: express.Response, next: express.NextFunction) {
  const map = req.body;
  const paperSize = req.body.paperSize || 'A4';
  const includeLetterVictims = req.body.includeLetterVictims === true;
  const includeCognitiveTargets = req.body.includeCognitiveTargets !== false;

  if (!map || !map.cells) {
    return res.status(400).send({
      msg: 'Invalid map data',
    });
  }

  // Convert cells from object map to array if necessary
  if (!Array.isArray(map.cells)) {
    const cells = [];
    for (const i in map.cells) {
      if (map.cells.hasOwnProperty(i)) {
        const cell = map.cells[i];
        if (isNaN(Number(i))) {
          const coords = i.split(',');
          cell.x = parseInt(coords[0]);
          cell.y = parseInt(coords[1]);
          cell.z = parseInt(coords[2]);
        }
        cells.push(cell);
      }
    }
    map.cells = cells;
  }

  mazeMapPDF.generateAndSendPDF(res, map, paperSize, includeLetterVictims, includeCognitiveTargets);
}

async function handlePublicMapImagePDF(req: express.Request, res: express.Response, next: express.NextFunction) {
  const map = req.body;
  const paperSize = req.body.paperSize || 'A4';

  if (!map || !map.cells) {
    return res.status(400).send({
      msg: 'Invalid map data',
    });
  }

  // Convert cells from object map to array if necessary
  if (!Array.isArray(map.cells)) {
    const cells = [];
    for (const i in map.cells) {
      if (map.cells.hasOwnProperty(i)) {
        const cell = map.cells[i];
        if (isNaN(Number(i))) {
          const coords = i.split(',');
          cell.x = parseInt(coords[0]);
          cell.y = parseInt(coords[1]);
          cell.z = parseInt(coords[2]);
        }
        cells.push(cell);
      }
    }
    map.cells = cells;
  }

  await mazeMapPDF.generateAndSendBulkMapImagesPDF(
    res,
    [map],
    map.competitionName || 'Competition',
    map.leagueName || 'League',
    paperSize
  );
}

async function handlePublicMapImagePNG(req: express.Request, res: express.Response, next: express.NextFunction) {
  const map = req.body;

  if (!map || !map.cells) {
    return res.status(400).send({
      msg: 'Invalid map data',
    });
  }

  // Convert cells from object map to array if necessary
  if (!Array.isArray(map.cells)) {
    const cells = [];
    for (const i in map.cells) {
      if (map.cells.hasOwnProperty(i)) {
        const cell = map.cells[i];
        if (isNaN(Number(i))) {
          const coords = i.split(',');
          cell.x = parseInt(coords[0]);
          cell.y = parseInt(coords[1]);
          cell.z = parseInt(coords[2]);
        }
        cells.push(cell);
      }
    }
    map.cells = cells;
  }

  const buffer = await mazeSSR.generatePNG(map, map.rule || '2026');
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(map.name || 'map')}.png"`);
  res.send(buffer);
}

function getMapsFromRequest(req: express.Request, callback: (error: ApiError | null, maps: MazeExportMap[] | null) => void) {
  const competitionId = req.query.competition;
  // A name, not an object (stripOperators takes the operators out of it, but not the rest)
  const leagueId = typeof req.query.league === 'string' ? req.query.league : undefined;
  const mapIds = typeof req.query.ids === 'string' ? req.query.ids.split(',') : (req.params.map ? [req.params.map] : null);

  let mapQuery;
  if (mapIds) {
    mapQuery = mazeMap.find({ _id: { $in: mapIds.filter(ObjectId.isValid) } });
  } else if (typeof competitionId === 'string' && ObjectId.isValid(competitionId)) {
    mapQuery = mazeMap.find({ competition: competitionId, league: leagueId });
  } else {
    return callback(new Error('Missing selection'), null);
  }

  mapQuery.populate('competition', 'name').lean<MazeExportMap[]>().exec(callback);
}

function handleExport(req: express.Request, res: express.Response) {
  const { type, format } = req.query;
  const rule = typeof req.query.rule === 'string' ? req.query.rule : '2026';

  getMapsFromRequest(req, async (err, maps) => {
    if (err) {
      return res.status(400).send({ msg: err.message });
    }
    if (!maps || maps.length === 0) {
      return res.status(404).send({ msg: 'No maps found' });
    }

    const competitionId = maps[0].competition ? maps[0].competition._id : undefined;

    if (!auth.authCompetition(req.user, competitionId, ACCESSLEVELS.ADMIN)) {
      return res.status(401).send({
        msg: 'You have no authority to access this api',
      });
    }

    const competitionName = maps[0].competition ? maps[0].competition.name : 'Competition';
    const leagueName = maps[0].league || 'League';

    if (type === 'targets') {
      const paperSize = typeof req.query.paperSize === 'string' ? req.query.paperSize : 'A4';
      const includeLetterVictims = req.query.includeLetterVictims === 'true';
      const includeCognitiveTargets = req.query.includeCognitiveTargets !== 'false';
      return mazeMapPDF.generateAndSendBulkPDF(
        res,
        maps,
        competitionName,
        leagueName,
        paperSize,
        includeLetterVictims,
        includeCognitiveTargets
      );
    }

    if (type === 'scoresheets') {
      return await scoreSheetPDFMaze2.generateScoreSheetsFromMaps(res, maps, rule, true);
    }

    if (type === 'maps') {
      if (format === 'png') {
        const archive = archiver('zip', { zlib: { level: 9 } });
        res.attachment('maps.zip');
        archive.pipe(res);
        for (const map of maps) {
          const buffer = await mazeSSR.generatePNG(map, rule);
          archive.append(buffer, { name: `${map.name || map._id}.png` });
        }
        return archive.finalize();
      }
      const paperSize = typeof req.query.paperSize === 'string' ? req.query.paperSize : 'A4';
      return mazeMapPDF.generateAndSendBulkMapImagesPDF(
        res,
        maps,
        competitionName,
        leagueName,
        paperSize
      );
    }

    res.status(400).send('Invalid export type');
  });
}

function getMapImage(req: express.Request, res: express.Response) {
  const mapid = req.params.mapid;
  if (!ObjectId.isValid(mapid)) {
    return res.status(400).send('Invalid map ID');
  }

  mazeMap.findById(mapid).lean<Omit<MazeRenderMap, 'competition'>>().exec(async (err, map) => {
    if (err || !map) {
      return res.status(404).send('Map not found');
    }
    const buffer = await mazeSSR.generatePNG(map, typeof req.query.rule === 'string' ? req.query.rule : '2026');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(map.name || mapid)}.png"`);
    res.send(buffer);
  });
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
