import type { Server as SocketServer } from 'socket.io';
import type { ApiError } from '../../shared/apiTypes';
import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import { technicalChallenge } from '../../models/competition';
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import competitiondb = require('../../models/competition');
import initRunData = require('../../helper/initRunData');
import access = require('../../helper/access');

let socketIo: SocketServer | null = null;

export const connectSocketIo = function (io: SocketServer) {
  socketIo = io;
};


privateRouter.put('/:id', access.of(technicalChallenge, 'params.id', ACCESSLEVELS.JUDGE), function (req, res, next) {
  const id = req.params.id;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  technicalChallenge
    .findById(id)
    .exec(function (err: ApiError | null | undefined, dbData) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get data',
          err: err.message,
        });
      } else if (dbData) {
        if (
          !auth.authCompetition(
            req.user,
            dbData.competition,
            ACCESSLEVELS.JUDGE
          )
        ) {
          return res.status(401).send({
            msg: 'You have no authority to access this api!!',
          });
        }

        dbData.score = req.body.score;
        
        dbData.save(function (err: ApiError | null | undefined) {
          if (err) {
            logger.error(err);
            return res.status(400).send({
              err: err.message,
              msg: 'Could not save data',
            });
          }
          return res.status(200).send({
            msg: 'Saved data',
            score: dbData.score
          });
        });
      }
    });
});

privateRouter.get('/:competitionId/:leagueId', access.competition(ACCESSLEVELS.VIEW, 'params.competitionId'), function (req, res, next) {
  const competitionId = req.params.competitionId;
  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  const leagueId = req.params.leagueId;

  if (
  !auth.authCompetition(
      req.user,
      competitionId,
      ACCESSLEVELS.VIEW
    )
  ) {
    return res.status(401).send({
      msg: 'You have no authority to access this api!!',
    });
  }

  technicalChallenge
    .find({
      competition: competitionId
    })
    .populate({
      path:'team',
      match: {'league': {$eq: leagueId}}
     })
    .exec(function (err: ApiError | null | undefined, dbData) {
      dbData = dbData.filter(d => d.team != null);
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get data',
          err: err.message,
        });
      } else if (dbData) {
        return res.status(200).send(dbData);
      }
    });
});

adminRouter.post('/recovery/:competitionId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res) {
  const competitionId = req.params.competitionId;
  if (!auth.authCompetition(req.user, competitionId, ACCESSLEVELS.ADMIN)) return res.status(401).send(auth.NO_AUTHORITY);

  competitiondb.team
    .find({
      competition: competitionId
    })
    .exec(function (err: ApiError | null | undefined, dbTeams) {
      if (err) {
        logger.error(err);
      } else if (dbTeams) {
        for (let team of dbTeams) {
          competitiondb.technicalChallenge
            .findOne({
              team: team._id
            })
            .exec(function (err: ApiError | null | undefined, dbTC) {
              if (dbTC == null) {
                console.log("RECOVERY for " + team._id);
                const newTechnicalChallenge = new competitiondb.technicalChallenge({
                  competition: competitionId,
                  team: team._id,
                  score: 0
                });
                newTechnicalChallenge.save(function (err: ApiError | null | undefined, data) {
                  if (err) {
                    logger.error(err);
                  }
                });
              }
            });
        }
        res.status(200).send({
          msg: 'Recovery done'
        });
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
