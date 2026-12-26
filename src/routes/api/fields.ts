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
//= =======================================================================
//                          /maps Api endpoints
//= =======================================================================

publicRouter.get('/', access.superAdmin('the fields of every competition'), function (req, res) {
  query.doFindResultSortQuery(req, res, null, null, competitiondb.field);
});

publicRouter.get('/:fieldid', access.loggedIn('a field, for the signage displays'), function (req, res, next) {
  const id = req.params.fieldid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  query.doIdQuery(req, res, id, '', competitiondb.field);
});

adminRouter.delete('/:fieldid', access.of(competitiondb.field, 'params.fieldid', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const id = req.params.fieldid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.field.deleteOne({ _id: id }, function (err: ApiError | null | undefined) {
    if (err) {
      logger.error(err);
      res.status(400).send({ msg: 'Could not remove field', err: err.message });
    } else {
      res.status(200).send({ msg: 'Field has been removed!' });
    }
  });
});

adminRouter.post('/', access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), function (req, res) {
  const field = req.body;
  if (!auth.authCompetition(req.user, field.competition, ACCESSLEVELS.ADMIN)) return res.status(401).send(auth.NO_AUTHORITY);

  const newField = new competitiondb.field({
    name: field.name,
    competition: field.competition
  });

  newField.save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({ msg: 'Error saving field', err: err.message });
    } else {
      res.location(`/api/fields/${data._id}`);
      res.status(201).send({ msg: 'New field has been saved', id: data._id });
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
