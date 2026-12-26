import type { ApiError } from '../shared/apiTypes';
// -*- tab-width: 2 -*-
import express = require('express');

const publicRouter = express.Router();

import urlDb = require('../models/shortURL');

import { mainLogger as logger } from '../config/logger';

/* GET home page. */

publicRouter.get('/:name', function (req, res, next) {
  const { name } = req.params;
  if (name) {
    urlDb.shortURL
      .findOne({
        shorted: name,
      })
      .lean()
      .exec(function (err: ApiError | null | undefined, data) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get data',
            err: err.message,
          });
        } else if (data) {
          res.redirect(data.transfer);
        } else {
          res.render('shortURL404', { user: req.user });
        }
      });
  } else {
    next();
  }
});

publicRouter.all('*', function (req, res, next) {
  next();
});

export { publicRouter as public };
