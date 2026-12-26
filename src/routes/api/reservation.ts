import { requestAddress as getIP } from '../../helper/requestAddress';
import type { Server as SocketServer } from 'socket.io';
import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import nodemailer = require('nodemailer');
import { ACCESSLEVELS } from '../../models/user';
import auth = require('../../helper/authLevels');
import { mainLogger as logger } from '../../config/logger';
import reservationDb = require('../../models/reservation');
import competitiondb = require('../../models/competition');
import access = require('../../helper/access');


const S = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const N = 32;

const TRANSPARENT_GIF_BUFFER = Buffer.from(
  'R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=',
  'base64'
);



let smtp;
if (process.env.MAIL_SMTP &&process.env.MAIL_PORT &&process.env.MAIL_FROM) {
  let smtp_conf: import("nodemailer/lib/smtp-transport").Options & { use_authentication?: boolean };
  if(process.env.MAIL_USER && process.env.MAIL_PASS){
    smtp_conf = {
      host: process.env.MAIL_SMTP,
      port: Number(process.env.MAIL_PORT),
      secure: Number(process.env.MAIL_PORT) == 465,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    };
  }else{
    //No auth
    smtp_conf = {
      host: process.env.MAIL_SMTP,
      port: Number(process.env.MAIL_PORT),
      use_authentication: false,
      tls: {
          rejectUnauthorized: false
      }
    };
  }
  smtp = nodemailer.createTransport(smtp_conf);
} else {
  smtp = null;
}

let socketIo: SocketServer | null = null;

export const connectSocketIo = function (io: SocketServer) {
  socketIo = io;
};


adminRouter.post('/config/:competitionId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
  const competitionId = req.params.competitionId;
  let resvData = req.body;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }

  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  resvData.competition = competitionId;

  new reservationDb.reservation(resvData).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Error saving resv table in db',
        err: err.message,
      });
    }
    return res.status(201).send({
      id: data._id,
    });
  });
});

adminRouter.get('/config/:competitionId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
  const competitionId = req.params.competitionId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  reservationDb.reservation
    .find({
      competition: competitionId,
    })
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();
      return res.status(200).send(dbResv);
    });
});

adminRouter.get('/config/:competitionId/:resvId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(reservationDb.reservation, 'params.resvId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const resvId = req.params.resvId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  reservationDb.reservation
    .findOne({
      _id: resvId,
      competition: competitionId,
    })
    .populate("slot.booked")
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();
      return res.status(200).send(dbResv);
    });
});

adminRouter.delete('/config/:competitionId/:resvId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(reservationDb.reservation, 'params.resvId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const resvId = req.params.resvId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  reservationDb.reservation
    .deleteOne({
      _id: resvId,
      competition: competitionId,
    })
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not delete resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();
      if (socketIo != null) {
        socketIo.sockets.in(`reservation/${resvId}`).emit('update', {});
      }
      return res.status(200).send({
        msg: "Deleted"
      });
    });
});

adminRouter.put('/config/:competitionId/:resvId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(reservationDb.reservation, 'params.resvId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const resvId = req.params.resvId;
  let resvData = req.body;
  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  reservationDb.reservation
    .findById(resvId)
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();

      resvData.competition = competitionId;
      dbResv.i18n = resvData.i18n;
      dbResv.languages = resvData.languages;
      dbResv.deadline = resvData.deadline;
      dbResv.enable = resvData.enable;
      dbResv.league = resvData.league;
      dbResv.team = resvData.team;
      
      for(let slot of resvData.slot){
        let d = dbResv.slot.filter(s => s.slotId === slot.slotId);
        if(d.length == 1){
          slot.booked = d[0].booked;
        }else{
          slot.booked = [];
        }
      }
      dbResv.slot = resvData.slot;

      dbResv.save(function (err: ApiError | null | undefined, data) {
        if (err) {
          logger.error(err);
          return res.status(500).send({
            msg: err.message,
          });
        } else {
          if (socketIo != null) {
            socketIo.sockets.in(`reservation/${resvId}`).emit('update', {});
          }
          return res.status(200).send({
            msg: 'Saved',
          });
        }
      });
    });
});

adminRouter.put('/admin/:competitionId/:resvId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(reservationDb.reservation, 'params.resvId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const resvId = req.params.resvId;
  let resvData = req.body;
  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  reservationDb.reservation
    .findById(resvId)
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();

      for(let slot of dbResv.slot){
        if(slot.slotId == resvData.slotId){
          slot.booked = [];
          for(let b of resvData.booked){
            slot.booked.push(b._id);
          }
          break;
        }
      }

      dbResv.save(function (err: ApiError | null | undefined, data) {
        if (err) {
          logger.error(err);
          return res.status(500).send({
            msg: err.message,
          });
        } else {
          if (socketIo != null) {
            socketIo.sockets.in(`reservation/${resvId}`).emit('update', {});
          }
          return res.status(200).send({
            msg: 'Saved',
          });
        }
      });
    });
});

publicRouter.get('/book/:teamId/:token/:resvId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const resvId = req.params.resvId;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }

  competitiondb.team.findOne({
    "_id": teamId,
    "document.token": token
  })
  .exec(function (err: ApiError | null | undefined, team) {
    if (err || team == null) {
      if (!err) err = { message: 'No team found' };
      return res.status(403).send({
      });
    } else if (team) {
      reservationDb.reservation
      .findOne({
        _id: resvId,
        competition: team.competition,
        enable: true,
        $or: [
          {league: team.league},
          {team: teamId}
        ]
      })
      .exec(function (err: ApiError | null | undefined, dbResv) {
        if (err || dbResv == null) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get resv',
            err: err,
          });
        }

        let slot = [];
        for(let s of dbResv.slot){
          let available = s.max - s.booked.length;
          let tmp = {
            start: s.start,
            duration: s.duration,
            available,
            slotId: s.slotId,
            myBooked: s.booked.some(b => String(b) == teamId)
          }
          slot.push(tmp);
        }
        
        return res.status(200).send({
          deadline: dbResv.deadline,
          i18n: dbResv.i18n,
          languages: dbResv.languages,
          description: (dbResv as typeof dbResv & { description?: string }).description,
          slot
        });
      });
    }
  });
});

publicRouter.post('/book/:teamId/:token/:resvId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const resvId = req.params.resvId;
  const slotId = req.body.slotId;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }

  competitiondb.team.findOne({
    "_id": teamId,
    "document.token": token
  })
  .exec(function (err: ApiError | null | undefined, team) {
    if (err || team == null) {
      if (!err) err = { message: 'No team found' };
      return res.status(403).send({
        msg: 'No team found'
      });
    } else if (team) {
      reservationDb.reservation
      .findOne({
        _id: resvId,
        competition: team.competition,
        enable: true,
        deadline: {$gte: new Date()},
        $or: [
          {league: team.league},
          {team: teamId}
        ]
      })
      .exec(function (err: ApiError | null | undefined, dbResv) {
        if (err || dbResv == null) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get resv',
            err: err,
          });
        }

        for(let s of dbResv.slot){
          if(s.booked.some(b => String(b) == teamId)){
            return res.status(400).send({
              msg: 'It is not allowed to book more than one slot.'
            });
          }
        }

        let slotNum = dbResv.slot.findIndex(s => s.slotId == slotId);
        if(slotNum != -1){
          let s = dbResv.slot[slotNum];
          let available = s.max - s.booked.length;
          if(available > 0){
            s.booked.push(new ObjectId(teamId));
            dbResv.save(function (err: ApiError | null | undefined, data) {
              if (err) {
                logger.error(err);
                return res.status(500).send({
                  msg: err.message,
                });
              } else {
                if (socketIo != null) {
                  socketIo.sockets.in(`reservation/${resvId}`).emit('update', {});
                }
                return res.status(200).send({
                  msg: 'Booked',
                  slotId: slotId
                });
              }
            });
          }else{
            return res.status(400).send({
              msg: "You're a little late! It seems that another team has already booked the slot... Please try to book another slot."
            });
          }
        }else{
          return res.status(400).send({
            msg: 'The slot you have specified is not available.'
          });
        }
      });
    }
  });
});

publicRouter.post('/cancel/:teamId/:token/:resvId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const resvId = req.params.resvId;
  const slotId = req.body.slotId;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(resvId)) {
    return next();
  }
  if(!slotId){
    return res.status(400).send({
      msg: 'Please specify slotId'
    });
  }

  competitiondb.team.findOne({
    "_id": teamId,
    "document.token": token
  })
  .exec(function (err: ApiError | null | undefined, team) {
    if (err || team == null) {
      if (!err) err = { message: 'No team found' };
      return res.status(403).send({
        msg: 'No team found'
      });
    } else if (team) {
      reservationDb.reservation
      .findOne({
        _id: resvId,
        competition: team.competition,
        enable: true,
        deadline: {$gte: new Date()},
        $or: [
          {league: team.league},
          {team: teamId}
        ]
      })
      .exec(function (err: ApiError | null | undefined, dbResv) {
        if (err || dbResv == null) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get resv',
            err: err,
          });
        }

        let slotNum = dbResv.slot.findIndex(s => s.slotId == slotId);
        if(slotNum != -1){
          let s = dbResv.slot[slotNum];
          s.booked = s.booked.filter(b => String(b) != teamId);
          dbResv.save(function (err: ApiError | null | undefined, data) {
            if (err) {
              logger.error(err);
              return res.status(500).send({
                msg: err.message,
              });
            } else {
              if (socketIo != null) {
                socketIo.sockets.in(`reservation/${resvId}`).emit('update', {});
              }
              return res.status(200).send({
                msg: 'Deleted',
                slotId: slotId
              });
            }
          });
        }else{
          return res.status(400).send({
            msg: 'The slot you have specified is not available.'
          });
        }
      });
    }
  });
});

publicRouter.post('/list/:competitionId', access.team({ teamAt: 'body.team', tokenAt: 'body.token', inCompetition: 'params.competitionId' }), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const teamId = req.body.team;
  const leagueId = req.body.league;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(teamId)) {
    return next();
  }

  reservationDb.reservation
    .find({
      competition: competitionId,
      enable: true,
      $or: [
        {league: leagueId},
        {team: teamId}
      ]
    })
    .select("_id deadline i18n languages")
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }

      if (!dbResv) return next();
      
      return res.status(200).send(dbResv);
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
