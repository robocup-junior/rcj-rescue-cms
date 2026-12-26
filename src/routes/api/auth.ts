import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const router = express.Router();
import validator = require('validator');
import passport = require('passport');
import userdb = require('../../models/user');
import { mainLogger as logger } from '../../config/logger';
import guessLimits = require('../../helper/guessLimits');
import access = require('../../helper/access');

//= =======================================================================
//                          auth(mixed) Api endpoints
//= =======================================================================

/**
 * @api {post} /auth/login Request login
 * @apiName PostLogin
 * @apiGroup Auth
 * @apiVersion 1.0.0
 * @apiDescription This authentication method uses cookies and for that you need suppot for cookies. The complete
 * return is in the cookie header. This is not the best way to do it (should use oauth2).
 *
 * @apiParam {String} username Username
 * @apiParam {String} password Password
 *
 * @apiSuccess (200) {String}   msg Bottled message
 *
 * @apiSuccess (400) {String}   msg Bottled message
 */
router.post('/login', access.anyone('logging in, the guesses limited'), guessLimits.login, function (req, res) {
  const { username } = req.body;
  const { password } = req.body;

  // (only names and passwords: an object here would be a query of the database)
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).send({ msg: 'Login failed' });
  }
  if (!validator.isAscii(password)) {
    return res.status(400).send({ msg: 'Invalid characters' });
  }

  passport.authenticate('local', function (err: ApiError | null | undefined, user: Express.User | false | null, info: unknown) {
    if (err) {
      // return next(err);
      logger.error(err);
      return res.status(400).send({ msg: err });
    }
    if (!user) {
      return res.status(400).send({ msg: 'Login failed' });
    }
    req.logIn(user, function (err: ApiError | null | undefined) {
      if (err) {
        logger.error(err);
        return res.status(400).send({ msg: err });
      }
      res.locals.user = username;
      return res.send({ msg: 'Login successful' });
    });
  })(req, res);
});

export = router;
