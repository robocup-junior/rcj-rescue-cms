import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const superRouter = express.Router();
import urlDb = require('../../models/shortURL');
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import access = require('../../helper/access');

superRouter.get('/', access.superAdmin(), function (req, res) {
  urlDb.shortURL
    .find({})
    .lean()
    .exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get users',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

superRouter.delete('/:shortId', access.superAdmin(), function (req, res, next) {
  const id = req.params.shortId;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  urlDb.shortURL.deleteOne(
    {
      _id: id,
    },
    function (err: ApiError | null | undefined) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove url shortening',
          err: err.message,
        });
      } else {
        res.status(200).send({
          msg: 'Setting has been removed!',
        });
      }
    }
  );
});

superRouter.post('/', access.superAdmin(), function (req, res) {
  const set = req.body;

  const newSetting = new urlDb.shortURL({
    name: set.name,
    shorted: set.shorted,
    transfer: set.transfer,
  });

  urlDb.shortURL.findOne(
    {
      name: newSetting.name,
    },
    function (err: ApiError | null | undefined, dbURL: import("../../models/shortURL").ShortURLDocument | null) {
      if (dbURL) {
        dbURL.shorted = newSetting.shorted;
        dbURL.transfer = newSetting.transfer;

        dbURL.save(function (err: ApiError | null) {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not register url shortening :(',
            });
          }
          res.status(200).send({
            msg: 'Setting has been registered!',
          });
        });
      } else {
        newSetting.save(function (err) {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not register url shortening :(',
            });
          }
          res.status(200).send({
            msg: 'Setting has been registered!',
          });
        });
      }
    }
  );
});

export { superRouter as super };
