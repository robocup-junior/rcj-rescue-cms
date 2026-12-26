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
import surveyDb = require('../../models/survey');
import competitiondb = require('../../models/competition');
import fsModule = require('fs-extra');
let fs = fsModule;
import sanitize = require('sanitize-filename');
import gracefulFs = require('graceful-fs');
fs = gracefulFs.gracefulify(fs);
import multer = require('multer');
import path = require('path');
import mkdirp = require('mkdirp');
import crypto = require('crypto');
import access = require('../../helper/access');
import safePath = require('../../helper/safePath');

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


adminRouter.post('/edit/:competitionId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
  const competitionId = req.params.competitionId;
  let sdata = req.body;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }

  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  sdata.competition = competitionId;

  new surveyDb.survey(sdata).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Error saving in db',
        err: err.message,
      });
    }
    return res.status(201).send({
      id: data._id,
    });
  });
});

adminRouter.get('/list/:competitionId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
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

  surveyDb.survey
    .find({
      competition: competitionId,
    })
    .exec(function (err: ApiError | null | undefined, dbSurvey) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get survey',
          err: err.message,
        });
      }
      if (!dbSurvey) return next();
      return res.status(200).send(dbSurvey);
    });
});

adminRouter.get('/edit/:competitionId/:surveyId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(surveyDb.survey, 'params.surveyId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const surveyId = req.params.surveyId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(surveyId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  surveyDb.survey
    .findOne({
      _id: surveyId,
      competition: competitionId,
    })
    .exec(function (err: ApiError | null | undefined, dbSurvey) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }
      if (!dbSurvey) return next();
      return res.status(200).send(dbSurvey);
    });
});

adminRouter.delete('/delete/:competitionId/:surveyId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(surveyDb.survey, 'params.surveyId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const surveyId = req.params.surveyId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(surveyId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  surveyDb.survey
    .deleteOne({
      _id: surveyId,
      competition: competitionId,
    })
    .exec(function (err: ApiError | null | undefined, dbResv) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not delete survey',
          err: err.message,
        });
      }
      surveyDb.surveyAnswer
      .deleteMany({
        survey: surveyId,
        competition: competitionId,
      })
      .exec(function (err: ApiError | null | undefined, dbResv) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not delete team survey',
            err: err.message,
          });
        }
        (fs.rmdir as unknown as typeof import("node:fs").rmdir)(safePath('survey', competitionId, surveyId), { recursive: true }, (err) => {
          if (err) {
            logger.error(err.message);
          }
        });
        return res.status(200).send({
          msg: "Deleted"
        });
      });
    });
});

adminRouter.put('/edit/:competitionId/:surveyId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(surveyDb.survey, 'params.surveyId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const surveyId = req.params.surveyId;
  let sData = req.body;
  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(surveyId)) {
    return next();
  }
  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  surveyDb.survey
    .findOne({
      _id: surveyId,
      competition: competitionId
    })
    .exec(function (err: ApiError | null | undefined, dbSurvey) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get survey',
          err: err.message,
        });
      }
      if (!dbSurvey) return next();

      sData.competition = competitionId;
      dbSurvey.i18n = sData.i18n;
      dbSurvey.languages = sData.languages;
      dbSurvey.deadline = sData.deadline;
      dbSurvey.open = sData.open;
      dbSurvey.enable = sData.enable;
      dbSurvey.league = sData.league;
      dbSurvey.team = sData.team;
      dbSurvey.reEdit = sData.reEdit;
      dbSurvey.questions = sData.questions;

      dbSurvey.save(function (err: ApiError | null | undefined, data) {
        if (err) {
          logger.error(err);
          return res.status(500).send({
            msg: err.message,
          });
        } else {
          return res.status(200).send({
            msg: 'Saved',
          });
        }
      });
    });
});

publicRouter.get('/list/:competitionId/:leagueId/:teamId', access.team({ tokenAt: 'query.token', inCompetition: 'params.competitionId' }), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const leagueId = req.params.leagueId;
  const teamId = req.params.teamId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(teamId)) {
    return next();
  }

  surveyDb.survey
    .find({
      competition: competitionId,
      enable: true,
      open: {$lt: new Date()},
      $or: [
        {league: leagueId},
        {team: teamId}
      ]
    })
    .select("_id name i18n languages deadline open reEdit")
    .exec(function (err: ApiError | null | undefined, dbSurvey) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get resv',
          err: err.message,
        });
      }
      if (!dbSurvey) return next();

      surveyDb.surveyAnswer
      .find({
        competition: competitionId,
        team: teamId
      })
      .exec(function (err: ApiError | null | undefined, dbAnswer) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get answer',
            err: err,
          });
        }

        let resData = [];
        if(dbAnswer != null){
          for(let surv of dbSurvey){
            resData.push({
              '_id': surv._id,
              'reEdit': surv.reEdit,
              'sent': dbAnswer.some(a => a.survey!.toString() === surv._id.toString() && a.fixed),
              'deadline': surv.deadline,
              'open': surv.open,
              'i18n': surv.i18n,
              'languages': surv.languages
            });
          }
          return res.status(200).send(resData);
        }else{
          return res.status(200).send(dbSurvey);
        }
      });
    });
});

publicRouter.get('/question/:teamId/:token/:survId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const survId = req.params.survId;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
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
      surveyDb.survey
      .findOne({
        competition: team.competition,
        enable: true,
        open: {$lt: new Date()},
        $or: [
          {league: team.league},
          {team: team._id}
        ],
        _id: survId
      })
      .exec(function (err: ApiError | null | undefined, dbServ) {
        if (err || dbServ == null) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get resv',
            err: err,
          });
        }

        Reflect.deleteProperty(dbServ, 'team');
        Reflect.deleteProperty(dbServ, 'league');
        
        return res.status(200).send(dbServ);
      });
    }
  });
});

publicRouter.get('/answer/:teamId/:token/:survId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const survId = req.params.survId;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
    return next();
  }

  competitiondb.team.findOne({
    "_id": teamId,
    "document.token": token
  })
  .exec(function (err: ApiError | null | undefined, team) {
    if (err || team == null) {
      return res.status(400).send({
        msg: 'No team found'
      });
    } else if (team) {
      surveyDb.surveyAnswer
      .findOne({
        competition: team.competition,
        team: team._id,
        survey: survId
      })
      .exec(function (err: ApiError | null | undefined, dbAnswer) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            msg: 'Could not get answer',
            err: err,
          });
        }
        
        if(dbAnswer){
          return res.status(200).send(dbAnswer.answer);
        }else{
          return res.status(200).send([]);
        }  
      });
    }
  });
});

publicRouter.put('/answer/:teamId/:token/:survId', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;
  const survId = req.params.survId;
  const ansData = req.body;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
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
      surveyDb.survey
      .findOne({
        _id: survId,
        competition: team.competition,
        enable: true,
        open: {$lt: new Date()},
        $or: [
          {league: team.league},
          {team: team._id}
        ]
      })
      .exec(function (err: ApiError | null | undefined, survey) {
        if (err || survey == null) {
          return res.status(400).send({
            msg: 'Cloud not found survey master'
          });
        } else if (survey) {
          surveyDb.surveyAnswer
          .findOne({
            survey: survId,
            team: team._id,
            competition: team.competition
          })
          .exec(function (err: ApiError | null | undefined, ans) {
            let errMes = '';
            let admin = false;
            if(auth.authCompetition(req.user,team.competition,ACCESSLEVELS.ADMIN)){
              admin = true;
            }else if(survey.deadline < new Date()){
              return res.status(400).send({
                msg: 'Deadline has already passed...'
              });
            }
            if(ans == null){//NEW
              new surveyDb.surveyAnswer({
                survey: survId,
                team: team._id,
                competition: team.competition,
                answer: ansData,
                fixed: true
              }).save(function (err: ApiError | null | undefined, data) {
                if (err) {
                  logger.error(err);
                  return res.status(400).send({
                    msg: 'Error saving in db',
                    err: err.message,
                  });
                }
                return res.status(201).send({
                  id: data._id,
                });
              });
            }else{//UPDATE
              if(survey.reEdit || admin || ans.fixed == false){
                ans.answer = ansData;
                ans.fixed = true;
                ans.save(function (err: ApiError | null | undefined, data) {
                  if (err) {
                    logger.error(err);
                    return res.status(400).send({
                      msg: 'Error saving in db',
                      err: err.message,
                    });
                  }
                  return res.status(201).send({
                    msg: 'Updated'
                  });
                });
              }else{
                return res.status(400).send({
                  msg: 'This survey form does not allow for more than one submission'
                });
              }
            }
          });
        }
      });
    }
  });
});

publicRouter.get('/teamList/:teamId/:token', access.team(), function (req, res, next) {
  const teamId = req.params.teamId;
  const token = req.params.token;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }

  competitiondb.team.findOne({
    "_id": teamId,
    "document.token": token
  })
  .exec(function (err: ApiError | null | undefined, team) {
    if (err || team == null) {
      return res.status(400).send({
        msg: 'No team found'
      });
    } else if (team) {
      competitiondb.team
      .find(
        {
          competition: team.competition,
        },
        'name teamCode league'
      )
      .sort({teamCode: 1, name: 1 })
      .lean()
      .exec(function (err: ApiError | null | undefined, data) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get teams',
            err: err.message,
          });
        } else {
          res.status(200).send(data);
        }
      });
    }
  });
});

adminRouter.delete('/answer/:competitionId/:answerId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(surveyDb.surveyAnswer, 'params.answerId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const answerId = req.params.answerId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(answerId)) {
    return next();
  }

  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }
  
  surveyDb.surveyAnswer
  .deleteOne({
    _id: answerId,
    competition: competitionId
  })
  .exec(function (err: ApiError | null | undefined, dbAnswer) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Could not get answer',
        err: err,
      });
    }
    return res.status(200).send({
      msg: 'Deleted'
    });
  });
});

adminRouter.get('/answer/:competitionId/:survId', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), access.of(surveyDb.survey, 'params.survId', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const competitionId = req.params.competitionId;
  const survId = req.params.survId;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
    return next();
  }

  if(!auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){
    res.status(403).send({
      msg: 'Please check your permission.',
    });
    return;
  }

  surveyDb.survey
    .findOne({
      _id: survId,
      competition: competitionId
    })
    .exec(function (err: ApiError | null | undefined, dbSurvey) {
      if (err) {
        logger.error(err);
        return res.status(400).send({
          msg: 'Could not get survey',
          err: err.message,
        });
      }
      if (!dbSurvey) return next();

      let questionTypes: Record<string, string | undefined> = {};
      dbSurvey.questions.map(question => {
        questionTypes[String(question.questionId)] = question.type;
      })

      surveyDb.surveyAnswer
        .find({
          competition: competitionId,
          survey: dbSurvey._id
        })
        .populate<{team: competitiondb.TeamDocument}>({
          path: 'team',
          select: 'name teamCode league document.token'
        })
        .lean<(Omit<surveyDb.SurveyAnswerData, 'team' | 'answer'> & {team: competitiondb.TeamData & {_id: Types.ObjectId}; answer: (surveyDb.SurveyAnswerData['answer'][number] & {hash?: string})[]})[]>()
        .exec(function (err: ApiError | null | undefined, dbAnswer) {
          if (err) {
            logger.error(err);
            return res.status(400).send({
              msg: 'Could not get answer',
              err: err,
            });
          }
          dbAnswer.map(team => {
            team.answer.map(ans => {
              if (questionTypes[String(ans.questionId)] == 'file') {
                let path = safePath('survey', team.competition, dbSurvey._id, team.team._id, ans.questionId);
                let hash = md5(path);
                if (hash == '') ans.answer = "";
                else ans.hash = hash;
              }
            })
          })
          return res.status(200).send({
            questions: dbSurvey,
            answers: dbAnswer
          });
        });
    });

  
});

function md5(filePath: string) {
  try {
    let b = fs.readFileSync(filePath);
    let md5hash = crypto.createHash('md5');
    md5hash.update(b);
    return md5hash.digest("base64");
  } catch (e) {
    return '';
  }
}

publicRouter.post('/answer/:teamId/:token/:survId/file/:questionId', access.team(), function (req, res, next) {
  const { teamId, token, survId, questionId } = req.params;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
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
      surveyDb.survey
      .findOne({
        _id: survId,
        competition: team.competition,
        enable: true,
        open: {$lt: new Date()},
        $or: [
          {league: team.league},
          {team: team._id}
        ],
        "questions.questionId": questionId
      })
      .exec(function (err: ApiError | null | undefined, survey) {
        if (err || survey == null) {
          return res.status(400).send({
            msg: 'Cloud not found survey master'
          });
        } else if (survey) {
          // check response can be updated
          let canUpdate = false;
          if(auth.authCompetition(req.user,team.competition,ACCESSLEVELS.ADMIN)){
            canUpdate = true;
          }else if(survey.deadline < new Date()){
            return res.status(400).send({
              msg: 'Deadline has already passed...'
            });
          }
          if (survey.reEdit){
            canUpdate = true;
          }

          surveyDb.surveyAnswer
            .findOne({
              competition: team.competition,
              team: team._id,
              survey: survId
            })
            .exec(function (err: ApiError | null | undefined, dbAnswer) {
              if (err) {
                logger.error(err);
                return res.status(400).send({
                  msg: 'Could not get answer',
                  err: err,
                });
              }
              if (dbAnswer == undefined || dbAnswer.fixed == false) {
                canUpdate = true;
              }

              if (!canUpdate) {
                return res.status(400).send({
                  msg: 'Could not update answer',
                  err: err,
                });
              }

              const destination = safePath('survey', team.competition, survey._id, team._id);
              if (!fs.existsSync(destination)) {
                mkdirp.sync(destination);
              }
              const storage = multer.diskStorage({
                destination(req, file, callback) {
                  callback(
                    null,
                    destination
                  );
                },
                filename(req, file, callback) {
                  callback(null, questionId);
                },
              });

              const upload = multer({
                storage,
              }).single('file');

              upload(req, res, function (err: unknown) {
                if (err || !req.file) return res.status(400).send({ msg: "Could not upload the file" });
                let fileName = `${questionId}${path.extname(req.file.originalname)}`;
                let questionAnswerForFile = {
                  questionId: questionId,
                  answer: fileName
                };
                let answer = null;

                if(dbAnswer){
                  answer = dbAnswer;
                  let index = answer.answer.findIndex(a => a.questionId == questionId);
                  if (index == -1) {
                    answer.answer.push(questionAnswerForFile)
                  } else {
                    answer.answer[index] = questionAnswerForFile;
                  }
                }else{
                  answer = new surveyDb.surveyAnswer({
                    survey: survId,
                    team: team._id,
                    competition: team.competition,
                    answer: [questionAnswerForFile],
                    fixed: false
                  })
                }

                answer.save(function (err: ApiError | null | undefined, data) {
                  if (err) {
                    logger.error(err);
                    return res.status(400).send({
                      msg: 'Error saving in db',
                      err: err.message,
                    });
                  }
                  res.status(200).send({
                    msg: 'File is uploaded',
                    fileName: fileName
                  });
                });
              });
            });
        }
      });
    }
  });
});

const normalizeString = (str: string) => {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '');
}

publicRouter.get('/answer/:teamId/:token/:survId/file/:questionId', access.team(), function (req, res, next) {
  const { teamId, token, survId, questionId } = req.params;

  if (!ObjectId.isValid(teamId)) {
    return next();
  }
  if (!ObjectId.isValid(survId)) {
    return next();
  }

  competitiondb.team
    .findOne({
      _id: new ObjectId(teamId),
      'document.token': token
    })
    .exec(function (err: ApiError | null | undefined, dbTeam) {
      if (err || dbTeam == null) {
        if (!err) err = { message: 'No team found' };
        res.status(400).send({
          msg: 'Could not get team',
          err: err.message,
        });
      } else if (dbTeam != null) {
        surveyDb.surveyAnswer
          .findOne({
            competition: dbTeam.competition,
            team: dbTeam._id,
            survey: survId
          })
          .exec(function (err: ApiError | null | undefined, dbAnswer) {
            if (err) {
              logger.error(err);
              return res.status(400).send({
                msg: 'Could not get answer',
                err: err,
              });
            }

            if (!dbAnswer) return next();
            let questionAnswer = dbAnswer.answer.find(a => a.questionId == questionId);
            if (questionAnswer) {
              let originalFileName = questionAnswer.answer;
              let path = safePath('survey', dbTeam.competition, survId, dbTeam._id, sanitize(questionId));
              fs.stat(path, (err, stat) => {
                // Handle file not found
                if (err !== null) {
                  if(err.code === 'ENOENT'){
                    return res.status(404).send({
                      msg: 'File not found',
                    });
                  }
                  return res.status(500).send({
                    msg: 'Cloud not get file',
                  });
                }
                
                const stream = fs.createReadStream(path)
                stream.on('error', (error) => {
                    res.statusCode = 500
                    res.end('Cloud not make stream')
                })
                let head = {
                  'Content-Disposition': `attachment; filename=${dbTeam.teamCode}-${normalizeString(dbTeam.name)}-${originalFileName}`
                }
                res.writeHead(200, head);
                stream.pipe(res);
              });
            } else {
              return res.status(500).send({
                msg: 'Could not get original file name'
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
