import { copyProperties } from '../../helper/copyProperties';
import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const adminRouter = express.Router();
const superRouter = express.Router();
import userdb = require('../../models/user');
import { Types } from 'mongoose';
const { ObjectId } = Types;
import { mainLogger as logger } from '../../config/logger';
import auth = require('../../helper/authLevels');
import { ACCESSLEVELS } from '../../models/user';
import { sendMail, STAFF } from '../../helper/mailSender';
import access = require('../../helper/access');

adminRouter.get('/', access.anyAdmin('the users, to give them rights in a competition; their addresses for the super admins only'), function (req, res) {
  userdb.user
    .find({})
    // The addresses are for the super admins (who manage the users) only
    .select(`_id username ${req.user!.superDuperAdmin ? 'email ' : ''}admin superDuperAdmin competitions`)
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

superRouter.delete('/:userid', access.superAdmin(), function (req, res, next) {
  const id = req.params.userid;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  userdb.user.deleteOne(
    {
      _id: id,
    },
    function (err: ApiError | null | undefined) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove user',
          err: err.message,
        });
      } else {
        res.status(200).send({
          msg: 'User has been removed!',
        });
      }
    }
  );
});

superRouter.post('/', access.superAdmin(), function (req, res) {
  const user: import("../../helper/userTypes").UserData & { emailNotification?: boolean } = req.body;

  const newUser = new userdb.user({
    username: user.username,
    password: user.password,
    admin: user.admin,
    email: user.email,
    superDuperAdmin: user.superDuperAdmin,
    competitions: user.competitions,
  });

  userdb.user.findOne(
    {
      username: newUser.username,
    },
    function (err: ApiError | null | undefined, dbUser: import("../../helper/userTypes").UserDocument | null) {
      if (dbUser) {
        if (newUser.password != null) {
          dbUser.password = newUser.password;
        }
        dbUser.admin = newUser.admin;
        dbUser.superDuperAdmin = newUser.superDuperAdmin;
        dbUser.email = newUser.email;

        // logger.debug(dbUser)

        dbUser.save(function (err: ApiError | null) {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not regist user :(',
            });
            return;
          }
          res.status(200).send({
            msg: 'User has been registerd!',
          });
        });
      } else {
        newUser.save(function (err: ApiError | null) {
          if (err) {
            logger.error(err);
            res.status(400).send({
              msg: 'Could not regist user :(',
            });
            return;
          } else {
            res.status(200).send({
              msg: 'User has been registerd!',
            });
          }
        });
      }
    }
  );

  // Send account notification email
  if (user.emailNotification && user.email) {
    const variables = {
      userName: user.username,
      password: user.password,
      loginUrl: `${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/login`,
      contactAddress: String(process.env.MAIL_REPLY || process.env.MAIL_FROM)
    };
    const subject = "Welcome to RCJ CMS – Your Account Information";
    const templateName = "_Welcome to RCJ CMS – Your Account Information";
    sendMail(subject, templateName, "", variables, user.email, STAFF);
  }
});

adminRouter.put('/:userid/:competitionid/role', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionid'), function (req, res, next) {
  const { userid } = req.params;
  const { competitionid } = req.params;
  const role = Array.from(new Set<string>(req.body));
  

  if (!auth.authCompetition(req.user, competitionid, ACCESSLEVELS.ADMIN)) {
    res.status(401).send({
      msg: 'You have no authority to access this api',
    });
    return;
  }

  userdb.user.findById(userid).exec(function (err: ApiError | null | undefined, dbUser) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get user',
        err: err.message,
      });
    } else if (dbUser) {
      let j;
      for (j = 0; j < dbUser.competitions.length; j++) {
        if (String(dbUser.competitions[j].id) == competitionid) break;
      }

      if (j >= dbUser.competitions.length) {
        const newData = {
          id: new ObjectId(competitionid),
          accessLevel: 0,
          role: role
        };
        dbUser.competitions.push(newData);
      } else {
        dbUser.competitions[j].role = role;
      }

      dbUser.save(function (err: ApiError | null) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            err: err.message,
            msg: 'Could not save changes',
          });
        }
        return res.status(200).send({
          msg: 'Saved changes',
        });
      });
    }
  });
});

adminRouter.put('/:userid/:competitionid/:aLevel', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionid'), function (req, res, next) {
  const { userid } = req.params;
  const { competitionid } = req.params;
  const { aLevel } = req.params;

  if (!auth.authCompetition(req.user, competitionid, ACCESSLEVELS.ADMIN)) {
    res.status(401).send({
      msg: 'You have no authority to access this api',
    });
    return;
  }

  userdb.user.findById(userid).exec(function (err: ApiError | null | undefined, dbUser) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get user',
        err: err.message,
      });
    } else if (dbUser) {
      let j;
      for (j = 0; j < dbUser.competitions.length; j++) {
        if (String(dbUser.competitions[j].id) == competitionid) break;
      }

      if (j >= dbUser.competitions.length) {
        const newData = {
          id: new ObjectId(competitionid),
          accessLevel: Number(aLevel),
          role : []
        };
        dbUser.competitions.push(newData);
      } else {
        dbUser.competitions[j].accessLevel = Number(aLevel);
      }

      dbUser.save(function (err: ApiError | null) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            err: err.message,
            msg: 'Could not save changes',
          });
        }
        return res.status(200).send({
          msg: 'Saved changes',
        });
      });
    }
  });
});

// not good at security
superRouter.put('/:userid', access.superAdmin(), function (req, res, next) {
  const id = req.params.userid;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  const user: Partial<import("../../helper/userTypes").UserData> & { _id?: unknown; __v?: unknown; emailNotification?: boolean } = req.body;

  // Exclude fields that are not allowed to be publicly changed
  delete user._id;
  delete user.username;
  delete user.superDuperAdmin;
  delete user.admin;
  delete user.__v;
  delete user.password;

  // logger.debug(run)

  userdb.user.findById(id).exec(function (err: ApiError | null | undefined, dbUser) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get user',
        err: err.message,
      });
    } else if (dbUser) {
      // Recursively updates properties in "dbObj" from "obj"


      err = copyProperties(user, dbUser);

      if (err) {
        logger.error(err);
        return res.status(400).send({
          err: err.message,
          msg: 'Could not save user',
        });
      }

      dbUser.save(function (err: ApiError | null) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            err: err.message,
            msg: 'Could not save user',
          });
        }
        return res.status(200).send({
          msg: 'Saved user',
        });
      });
    }
  });
});

const privateRouter = express.Router();

privateRouter.post('/me/password', access.loggedIn("the user's own password"), function (req, res) {
  const { current, new: newPass, confirm } = req.body;

  if (newPass !== confirm) {
    return res.status(400).send({ msg: 'Passwords do not match' });
  }

  // Password validation: 8+ chars, 2+ types
  let types = 0;
  if (/[a-z]/.test(newPass)) types++;
  if (/[A-Z]/.test(newPass)) types++;
  if (/[0-9]/.test(newPass)) types++;
  if (/[^A-Za-z0-9]/.test(newPass)) types++;

  if (newPass.length < 8 || types < 2) {
    return res.status(400).send({ msg: 'Password does not meet the requirements' });
  }

  userdb.user.findById(req.user!._id).select('+password +salt').exec(function (err: ApiError | null | undefined, dbUser) {
    if (err || !dbUser) {
      return res.status(500).send({ msg: 'User not found' });
    }

    dbUser.comparePassword(current, function (isMatch) {
      if (!isMatch) {
        return res.status(400).send({ msg: 'Current password is incorrect' });
      }

      dbUser.updatePassword(newPass, function (err: ApiError | null) {
        if (err) {
          logger.error(err);
          return res.status(500).send({ msg: 'Failed to update password' });
        }
        return res.status(200).send({ msg: 'Password updated successfully' });
      });
    });
  });
});

export { adminRouter as admin };

export { superRouter as super };

export { privateRouter as private };
