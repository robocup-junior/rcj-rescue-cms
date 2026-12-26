import { requestAddress as getIP } from '../helper/requestAddress';
import type { ApiError } from '../shared/apiTypes';
// -*- tab-width: 2 -*-
import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import fs = require('fs');
import dateformat = require('dateformat');
import competitiondb = require('../models/competition');
import { mainLogger as logger } from '../config/logger';
import { Types } from 'mongoose';
const { ObjectId } = Types;
import auth = require('../helper/authLevels');
import { ACCESSLEVELS } from '../models/user';
const { LEAGUES } = competitiondb;
import mailDb = require('../models/mail');




function writeLog(req: express.Request, competitionId: string, teamId: string, message: string) {
  const output = `[${dateformat(new Date(), 'mm/dd/yy HH:MM:ss')}] ${getIP(
    req
  )} : ${message}\n`;
  fs.appendFile(
    `${__dirname}/../documents/${competitionId}/${teamId}/log.txt`,
    output,
    (err) => {
      if (err) logger.error(err.message);
    }
  );
}

// Input Registration Code / Mail Auth
publicRouter.get('/:competitionId/:leagueId', function (req, res, next) {
  const { competitionId } = req.params;
  const { leagueId } = req.params;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }

  if (
    LEAGUES.filter(function (elm) {
      return elm.indexOf(leagueId) != -1;
    }).length == 0
  ) {
    return next();
  }

  competitiondb.competition
    .findById(competitionId)
    .select("registration")
    .exec(function (err: ApiError | null | undefined, dbCompetition) {
      if (err || dbCompetition == null) {
        if (!err) err = { message: 'No competition found' };
          res.status(400).send({
            msg: 'Could not get competition',
            err: err.message,
          });
        } else if (dbCompetition) {
          const now = new Date();
          const timestamp = Math.floor(now.getTime() / 1000);
          let l = dbCompetition.registration.filter(r => r.league == leagueId && r.enable &&  r.deadline >= timestamp);
          if(l.length == 1){
            res.render('registration/top', {
              id: competitionId,
              user: req.user,
              leagueId: leagueId,
              fromAddress: process.env.MAIL_FROM
            });
          }else{
            res.render('registration/close', {
              id: competitionId,
              user: req.user,
              leagueId: leagueId
            });
          }
      }
    });
});


// Registration Form
publicRouter.get('/:authId/:token', function (req, res, next) {
  const { authId } = req.params;
  const { token } = req.params;

  if (!ObjectId.isValid(authId)) {
    return next();
  }

  mailDb.mailAuth
    .findOne({
      _id: authId,
      token: token
    })
    .populate<{ competition: import("../models/competition").CompetitionDocument }>("competition")
    .exec(function (err: ApiError | null | undefined, authInfo) {
      if (err || authInfo == null) {
        if (!err) err = { message: 'No Auth info found' };
        return res.render('registration/authError', {
          user: req.user
        });
      } else {
        authInfo.createdAt = new Date();
        authInfo.save(function (err: ApiError | null | undefined, authData) {
          if (err) {
            logger.error(err);
          } else {
            return res.render('registration/form', {
              id: authInfo.competition._id,
              user: req.user,
              leagueId: authInfo.league,
              consentForm: authInfo.competition.consentForm,
              authId: authId,
              token: token,
              mail: authInfo.mail
            });
          }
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
