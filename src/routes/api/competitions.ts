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
import fs = require('fs');
import mkdirp = require('mkdirp');
import competitiondb = require('../../models/competition');

import userdb = require('../../models/user');
const lineMapsApi: typeof import('./lineMaps') = require('./lineMaps');
const mazeMapsApi: typeof import('./mazeMaps') = require('./mazeMaps');
import { mainLogger as logger } from '../../config/logger';
import auth = require('../../helper/authLevels');

const { LEAGUES, LEAGUES_JSON, LINE_LEAGUES, MAZE_LEAGUES, SIM_LEAGUES } = competitiondb;

import { ACCESSLEVELS } from '../../models/user';
import access = require('../../helper/access');
import safePath = require('../../helper/safePath');


type CompetitionResponse = Omit<competitiondb.CompetitionData, 'documents' | 'leagues'> & {
  _id: Types.ObjectId;
  authLevel?: number;
  documents?: Omit<NonNullable<competitiondb.CompetitionData['documents']>, 'leagues'> & {
    leagues?: NonNullable<competitiondb.CompetitionData['documents']>['leagues'];
  };
  leagues: (competitiondb.CompetitionData['leagues'][number] & {name?: string; type?: string})[];
};

publicRouter.get('/', access.anyone('the competitions are public'), function (req, res) {
  competitiondb.competition
    .find({})
    .lean<CompetitionResponse[]>()
    .exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get competitions',
          err: err.message,
        });
      } else {
        for (let i = 0; i < data.length; i++) {
          if (req.user)
            data[i].authLevel = auth.competitionLevel(req.user, data[i]._id);
          else data[i].authLevel = 0;
          if (!data[i].color) data[i].color = '000000';
          if (!data[i].bkColor) data[i].bkColor = 'ffffff';
          if (!data[i].message) data[i].message = '';
          if (!data[i].description) data[i].description = '';
          if (!data[i].logo) data[i].logo = '/images/NoImage.png';
          const documents = data[i].documents;
          if (documents) delete documents.leagues;
        }

        res.status(200).send(data);
      }
    });
});

publicRouter.get('/leagues', access.anyone('of no competition'), async function (req, res, next) {
  res.send(LEAGUES_JSON);
});

publicRouter.get('/leagues/:league', access.anyone('of no competition'), async function (req, res, next) {
  const { league } = req.params;

  if (
    LEAGUES.filter(function (elm) {
      return elm.indexOf(league) != -1;
    }).length == 0
  ) {
    return next();
  }

  for (const j in LEAGUES_JSON) {
    if (LEAGUES_JSON[j].id == league) {
      const ret = {
        id: LEAGUES_JSON[j].id,
        type: LEAGUES_JSON[j].type,
        name: LEAGUES_JSON[j].name,
      };
      res.send(ret);
      break;
    }
  }
});

publicRouter.get('/:competition', access.anyone('the competitions are public'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.competition
    .findById(id)
    .lean<CompetitionResponse>()
    .exec(function (err: ApiError | null | undefined, data) {
      if (err || !data) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get competition',
        });
      } else {
        if (!data.color) data.color = '000000';
        if (!data.bkColor) data.bkColor = 'ffffff';
        if (!data.message) data.message = '';
        if (!data.description) data.description = '';
        if (!data.logo) data.logo = '/images/noLogo.png';
        if (data.documents) delete data.documents.leagues;
        for (let l of data.leagues) {
          let leagueDetails = LEAGUES_JSON.find((j) => j.id == l.league);
          l.name = leagueDetails!.name;
          l.type = leagueDetails!.type;
        }
        res.status(200).send(data);
      }
    });
});

publicRouter.get(
  '/:competition/documents/:leagueId',
  access.anyone('the documents asked of a league, for the teams'), function (req, res, next) {
    const id = req.params.competition;
    const lid = req.params.leagueId;

    if (!ObjectId.isValid(id)) {
      return next();
    }

    if (
      LEAGUES.filter(function (elm) {
        return elm.indexOf(lid) != -1;
      }).length == 0
    ) {
      return next();
    }

    competitiondb.competition
      .aggregate([
        { $match: { _id: new ObjectId(id) } },
        { $unwind: '$documents.leagues' },
        { $match: { 'documents.leagues.league': lid } },
      ])
      .exec(function (err: ApiError | null | undefined, data) {
        if (err || !data) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get competition',
          });
        } else if (data[0]) {
          if (data[0].documents.leagues.review)
            delete data[0].documents.leagues.review;
          res.status(200).send(data[0].documents.leagues);
        } else res.status(200).send(data);
      });
  }
);

privateRouter.get(
  '/:competition/documents/:leagueId/review',
  access.competition(ACCESSLEVELS.VIEW, 'params.competition', { orRole: 'INTERVIEW' }), async function (req, res, next) {
    const id = req.params.competition;
    const lid = req.params.leagueId;

    if (!ObjectId.isValid(id)) {
      return next();
    }

    if (
      LEAGUES.filter(function (elm) {
        return elm.indexOf(lid) != -1;
      }).length == 0
    ) {
      return next();
    }

    if (!auth.authCompetition(req.user, id, ACCESSLEVELS.VIEW) && !await auth.authCompetitionRole(req.user, id, "INTERVIEW")) {
      return res.status(401).send({
        msg: 'You have no authority to access this api',
      });
    }

    competitiondb.competition
      .aggregate([
        { $match: { _id: new ObjectId(id) } },
        { $unwind: '$documents.leagues' },
        { $match: { 'documents.leagues.league': lid } },
      ])
      .exec(function (err: ApiError | null | undefined, data) {
        if (err || !data) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get competition',
          });
        } else if (data[0]) res.status(200).send({
          blocks: data[0].documents.leagues.blocks,
          notifications: data[0].documents.leagues.notifications,
          languages: data[0].documents.leagues.languages,
          review: data[0].documents.leagues.review,
          publicToken: data[0].publicToken
        });
        else res.status(200).send(data);
      });
  }
);

adminRouter.put('/:competitionid', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionid'), function (req, res, next) {
  const id = req.params.competitionid;
  const data = req.body;

  if (!ObjectId.isValid(id)) {
    return next();
  }
  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  // Read, change and save the competition, again if another request saved it in between (the
  // document editors save as they are changed, and again from their save button)
  const update = function (retries: number) {
    competitiondb.competition.findById(id).exec(function (err: ApiError | null | undefined, dbCompetition) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get competition',
          err: err.message,
        });
      } else if (dbCompetition) {
        if (data.name != null) dbCompetition.name = data.name;
        if (data.rules != null) (dbCompetition as typeof dbCompetition & { rules?: unknown }).rules = data.rules;
        if (data.logo != null) dbCompetition.logo = data.logo;
        if (data.bkColor != null) dbCompetition.bkColor = data.bkColor;
        if (data.color != null) dbCompetition.color = data.color;
        if (data.message != null) dbCompetition.message = data.message;
        if (data.description != null)
          dbCompetition.description = data.description;
        if (data.preparation != null) dbCompetition.preparation = data.preparation;
        if (data.manualInput != null) dbCompetition.manualInput = data.manualInput;

        if (data.leagues != null) dbCompetition.leagues = data.leagues;
        if (data.documents != null) {
          if (data.documents.enable != null)
            dbCompetition.documents!.enable = data.documents.enable;
          if (data.documents.deadline != null)
            dbCompetition.documents!.deadline = data.documents.deadline;

          if (data.documents.league != null) {
            let updated = false;
            for (const l of dbCompetition.documents!.leagues) {
              if (l.league == data.documents.league) {
                if (data.documents.notifications != null)
                  l.notifications = data.documents.notifications;
                if (data.documents.blocks != null)
                  l.blocks = data.documents.blocks;
                if (data.documents.languages != null)
                  l.languages = data.documents.languages;
                if (data.documents.review != null)
                  l.review = data.documents.review;
                l.maxLength = data.documents.maxLength;
                updated = true;
              }
            }
            if (!updated) {
              const tmp = {
                league: data.documents.league,
                notifications: data.documents.notifications,
                blocks: data.documents.blocks,
                languages: data.documents.languages,
                review: data.documents.review,
                maxLength: data.documents.maxLength
              };
              dbCompetition.documents!.leagues.push(tmp);
            }
          }
        }

        dbCompetition.save(function (err: ApiError | null | undefined) {
          if (err && err.name == 'VersionError' && retries > 0) {
            // After a moment, which varies so that requests that clashed do not clash again
            return setTimeout(update, 5 + Math.random() * 20, retries - 1);
          }
          if (err) {
            logger.error(err);
            return res.status(400).send({
              err: err.message,
              msg: 'Could not save changes',
            });
          }
          res.status(200).send({
            msg: 'Settings has been saved',
          });
        });
      }
    });
  };
  update(10);
});

adminRouter.get('/:competition/teams/documents', access.competition(ACCESSLEVELS.ADMIN, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  competitiondb.team
    .find({
      competition: id,
    })
    .select(
      '_id name competition league country teamCode document.deadline document.enabled document.token document.public document.penalty'
    )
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
});

adminRouter.put('/:competition/teams/documents', access.competition(ACCESSLEVELS.ADMIN, 'params.competition'), access.competition(ACCESSLEVELS.ADMIN, 'body.competition'), access.of(competitiondb.team, 'body._id', ACCESSLEVELS.ADMIN), function (req, res, next) {
  const id = req.params.competition;
  const team = req.body;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (!auth.authCompetition(req.user, team.competition, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  competitiondb.team
    .findById(team._id)
    .select('document.deadline document.enabled document.public document.penalty')
    .exec(function (err: ApiError | null | undefined, dbTeam) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get teams',
          err: err.message,
        });
      } else {
        if (!dbTeam) return next();
        if (team.document.deadline != null || team.document.deadline === null)
          dbTeam.document!.deadline = team.document.deadline;
        if (team.document.enabled != null)
          dbTeam.document!.enabled = team.document.enabled;
        if (team.document.public != null)
          dbTeam.document!.public = team.document.public;
        if (team.document.penalty != null)
          dbTeam.document!.penalty = team.document.penalty;
        dbTeam.save(function (err) {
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

adminRouter.get('/:competition/registration', access.competition(ACCESSLEVELS.ADMIN, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  competitiondb.competition
    .findById(id)
    .select(
      'name registration consentForm'
    )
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
});

adminRouter.put('/:competition/registration', access.competition(ACCESSLEVELS.ADMIN, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;
  const {registration} = req.body;
  const {consentForm} = req.body;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  competitiondb.competition
    .findById(id)
    .select('registration consentForm')
    .exec(function (err: ApiError | null | undefined, dbCompetition) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get teams',
          err: err.message,
        });
      } else {
        if (!dbCompetition) return next();
        if(registration != null){
          for(let ap of registration){
            let ind = dbCompetition.registration.findIndex((a) => a.league === ap.league);
            if(ind == -1){
              dbCompetition.registration.push(ap);
            }else{
              dbCompetition.registration[ind] = ap;
            }
          }
        }
        if(consentForm != null) dbCompetition.consentForm = consentForm;
        
        dbCompetition.save(function (err) {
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

adminRouter.get('/:competition/adminTeams', access.competition(ACCESSLEVELS.ADMIN, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return next();
  }

  competitiondb.team
    .find(
      {
        competition: id,
      },
      '_id name competition league country teamCode email document.token document.deadline'
    )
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
});

privateRouter.get('/:competition/teams', access.loggedIn('the teams, as the public pages list them'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.team
    .find(
      {
        competition: id,
      },
      '_id name competition league inspected country checkin teamCode document.public'
    )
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
});

publicRouter.get('/:competition/teams/:teamid', access.competition(ACCESSLEVELS.VIEW, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;
  const tid = req.params.teamid;

  if (!ObjectId.isValid(id)) {
    return next();
  }
  if (!ObjectId.isValid(tid)) {
    return next();
  }

  competitiondb.team
    .findOne({
      competition: id,
      _id: tid,
    })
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
});

privateRouter.get('/:competition/:league/teams', access.loggedIn('the teams, as the public pages list them'), function (req, res, next) {
  const id = req.params.competition;
  const { league } = req.params;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  let leagueArr = [];
  if (league == 'line') {
    leagueArr = LINE_LEAGUES;
  } else if (league == 'maze') {
    leagueArr = MAZE_LEAGUES;
  } else if (league == 'simulation') {
    leagueArr = SIM_LEAGUES;
  } else if (
    LEAGUES.filter(function (elm) {
      return elm.indexOf(league) != -1;
    }).length == 0
  ) {
    return next();
  } else {
    leagueArr.push(league);
  }

  competitiondb.team
    .find(
      {
        competition: id,
        league: { $in: leagueArr },
      },
      '_id name competition league inspected country checkin teamCode'
    )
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
});

privateRouter.get('/:competition/:league/maps', access.competition(ACCESSLEVELS.VIEW, 'params.competition'), function (req, res, next) {
  const id = req.params.competition;
  const { league } = req.params;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  if (
    LINE_LEAGUES.filter(function (elm) {
      return elm.indexOf(league) != -1;
    }).length != 0
  ) {
    return lineMapsApi.getLineMaps(req, res);
  }

  if (
    MAZE_LEAGUES.filter(function (elm) {
      return elm.indexOf(league) != -1;
    }).length != 0
  ) {
    return mazeMapsApi.getMazeMaps(req, res);
  }

  return next();
});

publicRouter.get('/:competition/fields', access.anyone('the fields are public'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.field
    .find({
      competition: id,
    })
    .lean()
    .exec(function (err: ApiError | null | undefined, data: (competitiondb.FieldData & { _id: Types.ObjectId })[]) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get fields',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

publicRouter.get('/:competitionid/fields/:name', access.competition(ACCESSLEVELS.VIEW, 'params.competitionid'), function (req, res, next) {
  const id = req.params.competitionid;
  const { name } = req.params;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.field
    .find(
      {
        competition: id,
        name,
      },
      function (err: ApiError | null | undefined, data: (competitiondb.FieldData & { _id: Types.ObjectId })[]) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get fields',
          });
        } else {
          res.status(200).send(data);
        }
      }
    )
    .select('_id');
});

publicRouter.get('/:competition/rounds', access.anyone('the rounds are public'), function (req, res, next) {
  const id = req.params.competition;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.round
    .find({
      competition: id,
    })
    .lean()
    .exec(function (err: ApiError | null | undefined, data: (competitiondb.RoundData & { _id: Types.ObjectId })[]) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get rounds',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

publicRouter.get('/:competitionid/rounds/:name', access.competition(ACCESSLEVELS.VIEW, 'params.competitionid'), function (req, res, next) {
  const id = req.params.competitionid;
  const { name } = req.params;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  competitiondb.round
    .find(
      {
        competition: id,
        name,
      },
      function (err: ApiError | null | undefined, data: (competitiondb.RoundData & { _id: Types.ObjectId })[]) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get rounds',
          });
        } else {
          res.status(200).send(data);
        }
      }
    )
    .select('_id');
});

adminRouter.post('/', access.anyAdmin('a new competition, of which the user is made the admin'), function (req, res) {
  const competition = req.body;
  let leagues: {league: string; rule: string}[] = [];
  LEAGUES_JSON.forEach((e) => {
    leagues.push({
      league: e.id,
      rule: e.rules[e.rules.length - 1]
    });
  });

  new competitiondb.competition({
    name: competition.name,
    leagues: leagues
  }).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Error saving competition',
        err: err.message,
      });
    } else {
      const userid = req.user!._id;
      const competitionid = data._id;
      const aLevel = ACCESSLEVELS.ADMIN;

      let path = safePath('documents', competitionid);
      mkdirp.sync(path);

      path = safePath('survey', competitionid);
      mkdirp.sync(path);

      for(let l of LEAGUES){
        path = safePath('cabinet', competitionid, l);
        mkdirp.sync(path);
      }

      path = safePath('backup', competitionid);
      mkdirp.sync(path);

      path = safePath('mailAttachment', competitionid);
      mkdirp.sync(path);

      userdb.user.findById(userid).exec(function (err: ApiError | null | undefined, dbUser) {
        if (err) {
          logger.error(err);
          res.status(400).send({
            msg: 'Could not get user',
            err: err.message,
          });
        } else if (dbUser) {
          const newData = {
            id: competitionid,
            accessLevel: aLevel,
            role: [],
          };
          dbUser.competitions.push(newData);

          dbUser.save(function (err) {
            if (err) {
              logger.error(err);
              return res.status(400).send({
                err: err.message,
                msg: 'Could not save changes',
              });
            }
            res.status(201).send({
              msg: 'New competition has been saved',
              id: data._id,
            });
          });
        }
      });
    }
  });
});

adminRouter.delete('/:competitionid', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionid'), function (req, res, next) {
  const id = req.params.competitionid;

  if (!ObjectId.isValid(id)) {
    return next();
  }
  if (!auth.authCompetition(req.user, id, ACCESSLEVELS.ADMIN)) {
    return res.status(401).send({
      msg: 'You have no authority to access this api',
    });
  }

  competitiondb.competition.deleteMany(
    {
      _id: id,
    },
    function (err) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove competition',
          err: err.message,
        });
      } else {
        res.status(200).send({
          msg: 'Competition has been removed!',
        });
        
        fs.rm(safePath('documents', id), { recursive: true, force: true }, (err) => {
          if (err) {
            logger.error(err.message);
          }
        });

        fs.rm(safePath('cabinet', id), { recursive: true, force: true }, (err) => {
          if (err) {
            logger.error(err.message);
          }
        });

        fs.rm(safePath('survey', id), { recursive: true, force: true }, (err) => {
          if (err) {
            logger.error(err.message);
          }
        });
        fs.rm(safePath('mailAttachment', id), { recursive: true, force: true }, (err) => {
          if (err) {
            logger.error(err.message);
          }
        });

        // fs.rmdir(safePath('backup', id), { recursive: true }, (err) => {
        //   if (err) {
        //     logger.error(err.message);
        //   }
        // });
      }
    }
  );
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
