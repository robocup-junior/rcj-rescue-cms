// -*- tab-width: 2 -*-
import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
import auth = require('../helper/authLevels');
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { ACCESSLEVELS } from '../models/user';

import { mainLogger as logger } from '../config/logger';

/* GET home page. */

privateRouter.get(
  '/:competitionid/line/apteam/:team',
  function (req, res, next) {
    const id = req.params.competitionid;
    const tid = req.params.team;
    res.render('line_apTeam', { id, user: req.user, tid });
  }
);

privateRouter.get(
  '/:competitionid/maze/apteam/:team',
  function (req, res, next) {
    const id = req.params.competitionid;
    const tid = req.params.team;
    res.render('maze_apTeam', { id, user: req.user, tid });
  }
);

privateRouter.get('/:competitionid', function (req, res, next) {
  const id = req.params.competitionid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (auth.authCompetition(req.user, id, ACCESSLEVELS.VIEW))
    res.render('kiosk_home', { id, user: req.user });
  else res.render('access_denied', { user: req.user });
});

privateRouter.get('/:competitionid/:roundid', function (req, res, next) {
  const id = req.params.competitionid;
  const round = req.params.roundid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (auth.authCompetition(req.user, id, ACCESSLEVELS.VIEW))
    res.render('kiosk_home', { id, user: req.user, round });
  else res.render('access_denied', { user: req.user });
});

publicRouter.all('*', function (req, res, next) {
  next();
});

export { publicRouter as public };

export { privateRouter as private };
