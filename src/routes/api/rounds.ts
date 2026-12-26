import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import query = require('../../helper/query-helper');
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import competitiondb = require('../../models/competition');
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import access = require('../../helper/access');

publicRouter.get('/', access.superAdmin('the rounds of every competition'), function (req, res) {
  query.doFindResultSortQuery(req, res, null, null, competitiondb.round);
});

publicRouter.get('/:roundid', access.of(competitiondb.round, 'params.roundid', ACCESSLEVELS.VIEW), function (req, res, next) {
  const id = req.params.roundid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  query.doIdQuery(req, res, id, '', competitiondb.round);
});

adminRouter.delete('/:roundid', access.of(competitiondb.round, 'params.roundid', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const id = req.params.roundid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.round.deleteOne({ _id: id }, function (err: ApiError | null | undefined) {
    if (err) {
      logger.error(err);
      res.status(400).send({ msg: 'Could not remove round', err: err.message });
    } else {
      res.status(200).send({ msg: 'Round has been removed!' });
    }
  });
});

adminRouter.post('/', access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), function (req, res) {
  const round = req.body;
  if (!auth.authCompetition(req.user, round.competition, ACCESSLEVELS.ADMIN)) return res.status(401).send(auth.NO_AUTHORITY);

  const newRound = new competitiondb.round({
    name: round.name,
    competition: round.competition
  });

  newRound.save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({ msg: 'Error saving round', err: err.message });
    } else {
      res.location(`/api/rounds/${data._id}`);
      res.status(201).send({ msg: 'New round has been saved', id: data._id });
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
