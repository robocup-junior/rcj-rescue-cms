import mongoose = require('mongoose');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId
import crypto = require('crypto');
import cluster from 'node:cluster';

import { mainLogger as logger } from '../config/logger';
import env = require('node-env-file');
env('process.env')

export const LEAGUES_JSON: { id: string; type: 'line' | 'maze' | 'simulation'; name: string; rules: string[] }[] = require('../leagues')

export let LINE_LEAGUES: string[] = [];
export let MAZE_LEAGUES: string[] = [];
export let SIM_LEAGUES: string[] = [];
let OTHER_LEAGUES: string[] = [];

LEAGUES_JSON.map(l => {
  switch(l.type) {
    case 'line':
      LINE_LEAGUES.push(l.id);
      break;
    case 'maze':
      MAZE_LEAGUES.push(l.id);
      break;
    case 'simulation':
      SIM_LEAGUES.push(l.id);
      break;
    default:
      OTHER_LEAGUES.push(l.id);
  }
});

if(cluster.isPrimary){
  logger.debug("Available line leagues : " + LINE_LEAGUES);
  logger.debug("Available maze leagues : " + MAZE_LEAGUES);
  logger.debug("Available simulation leagues : " + SIM_LEAGUES);
  logger.debug("Available other leagues : " + OTHER_LEAGUES);
}

export const LEAGUES = ([] as string[]).concat(LINE_LEAGUES, MAZE_LEAGUES, SIM_LEAGUES, OTHER_LEAGUES);






const QUESTION_TYPES = ['input', 'select', 'scale', 'picture', 'movie', 'pdf', 'zip', 'run'];

export const SUM_OF_BEST_N_GAMES = "SUM_OF_BEST_N_GAMES"
export const MEAN_OF_NORMALIZED_BEST_N_GAMES = "MEAN_OF_NORMALIZED_BEST_N_GAMES"
export const MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT = "MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT"
export const GAMES_DOCUMENT_CHALLENGE = "GAMES_DOCUMENT_CHALLENGE"

export const NON_NORMALIZED_RANKING_MODE = [SUM_OF_BEST_N_GAMES];
export const NORMALIZED_RANKING_MODE = [MEAN_OF_NORMALIZED_BEST_N_GAMES, MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT, GAMES_DOCUMENT_CHALLENGE];
export const RANKING_MODE = ([] as string[]).concat(NON_NORMALIZED_RANKING_MODE, NORMALIZED_RANKING_MODE);
export const DOCUMENT_RANKING_MODE = [MEAN_OF_NORMALIZED_BEST_N_GAMES_NORMALIZED_DOCUMENT, GAMES_DOCUMENT_CHALLENGE];
export const TECHNICAL_CHALLENGE_RANKING_MODE = [GAMES_DOCUMENT_CHALLENGE];










/**
 *
 *@constructor
 *
 * @param {String} username - The username
 * @param {String} password - The password
 * @param {String} salt - The salt used, unique for every user
 * @param {Boolean} admin - If the user is admin or not
 */


const competitionSchema = new Schema({
  name: {type: String, unique: true},
  logo: {type: String, default: "/images/noLogo.png"},
  bkColor: {type: String, default: "#fff"},
  color: {type: String, default: "#000"},
  message: {type: String, default: ""},
  description: {type: String, default: ""},
  preparation: {type: Boolean, default: true},
  // Whether the judges are led to the manual input of score sheets (only where it is turned on)
  manualInput: {type: Boolean, default: false},
  leagues: [{
    'league': {type: String, enum: LEAGUES},
    'num': {type: Number, default: 20},
    'mode': {type: String, enum: RANKING_MODE, default: RANKING_MODE[0]},
    'disclose': {type: Boolean, default: false},
    'rule': {type: String}
  }],
  publicToken: {type: String, default: function(){
    return crypto.randomBytes(16).reduce((p, i) => p + (i % 32).toString(32), '')
  }, select: false},
  documents: {
    enable: {type: Boolean,  default: false},
    deadline: {type: Number, default: 0},
    leagues: [{
      'league': {type: String, enum: LEAGUES},
      'languages': [{
        'language': {type: String, default: ''},
        'enable': {type: Boolean, default: true}
      }],
      'notifications':[{
        'color' : {type: String, default: '273c75'},
        'bkColor' : {type: String, default: 'ccffff'},
        'i18n':[{
          'language' : {type: String, default: ''},
          'title' : {type: String, default: ''},
          'description' : {type: String, default: ''}
        }]
      }],
      'blocks': [{
        'i18n':[{
          'language' : {type: String, default: ''},
          'title': {type: String, default: ''},
        }],
        'color': {type: String, default: '2980b9'},
        'questions': [{
          'i18n':[{
            'language' : {type: String, default: ''},
            'question': {type: String, default: ''},
            'description': {type: String, default: ''},
            'example': {type: String, default: ''},
            'options': [{
              'value': {type: String, default: ''},
              'text': {type: String, default: ''}
            }]
          }],
          'type': {type: String, enum: QUESTION_TYPES},
          'required': {type: Boolean, default: true},
          'public': {type: Boolean, default: false},
          'fileName': {type: String, default: ''},
          'scale': {
            'least': {type: Number, default: 1},
            'most': {type: Number, default: 5}
          },
          'maxLength': {type: Number, default: null}
        }]
      }],
      'maxLength': {type: Number, default: null},
      'review': [{
        'i18n':[{
          'language' : {type: String, default: ''},
          'title': {type: String, default: ''},
        }],
        'color': {type: String, default: '2980b9'},
        'weight': {type: Number, default: 0, min: 0, max: 1},
        'linkedQuestionBlock': [{type: ObjectId}],
        'assignedReviewers': [
          {
            'reviewerId': {type: ObjectId},
            'teamIds': [{type: ObjectId}]
          }
        ],
        'questions': [{
          'i18n':[{
            'language' : {type: String, default: ''},
            'question': {type: String, default: ''},
            'description': {type: String, default: ''},
            'example': {type: String, default: ''},
            'options': [{
              'value': {type: String, default: ''},
              'text': {type: String, default: ''}
            }]
          }],
          'type': {type: String, enum: QUESTION_TYPES},
          'required': {type: Boolean, default: true},
          'fileName': {type: String, default: ''},
          'scale': {
            'least': {type: Number, default: 1},
            'most': {type: Number, default: 5}
          },
          'runReview': {
            'round': [{type: ObjectId, ref: 'Round'}],
            'map': [{type: ObjectId}],
            'movie': {type: String, default: ''}
          }
        }]
      }]
    }]
  },
  registration: {
    type: [new Schema({
      'league': {type: String, enum: LEAGUES},
      'enable': {type: Boolean,  default: false},
      'deadline': {type: Number, default: 0},
      'passCode': {type: String, default: function(){
        return crypto.randomBytes(8).toString('base64').substring(0, 8);
      }}
    })],
    default: [],
    select: false
  },
  consentForm: {type: String, default: ""}
})

competitionSchema.pre('deleteMany', function (next) {
  Round.deleteMany({ competition: this.getFilter()._id }, next);
  Team.deleteMany({ competition: this.getFilter()._id }, next);
  Field.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./document') as typeof import('./document')).review.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./lineMap') as typeof import('./lineMap')).lineMap.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./lineRun') as typeof import('./lineRun')).lineRun.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./mazeMap') as typeof import('./mazeMap')).mazeMap.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./mazeRun') as typeof import('./mazeRun')).mazeRun.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./mail') as typeof import('./mail')).mail.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./mail') as typeof import('./mail')).mailAuth.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./reservation') as typeof import('./reservation')).reservation.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./survey') as typeof import('./survey')).survey.deleteMany({ competition: this.getFilter()._id }, next);
  (require('./survey') as typeof import('./survey')).surveyAnswer.deleteMany({ competition: this.getFilter()._id }, next);
});

competitionSchema.pre('deleteOne', function (next) {
  Round.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  Team.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  Field.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./document') as typeof import('./document')).review.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./lineMap') as typeof import('./lineMap')).lineMap.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./lineRun') as typeof import('./lineRun')).lineRun.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mazeMap') as typeof import('./mazeMap')).mazeMap.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mazeRun') as typeof import('./mazeRun')).mazeRun.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mail') as typeof import('./mail')).mail.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mail') as typeof import('./mail')).mailAuth.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./reservation') as typeof import('./reservation')).reservation.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./survey') as typeof import('./survey')).survey.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./survey') as typeof import('./survey')).surveyAnswer.deleteMany({ competition: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  TechnicalChallenge.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
});

const signageSchema = new Schema({
  name       : {type: String, required: true},
  content :[{
      duration: {type: Number, required: true},
      type: {type: String, required: true},
      url: {type: String, required: true},
      group : {type: String , default: '0'},
      disable: {type: Boolean, default: false},
      onlyOnce: {type: Boolean, default: false},
      repeat: {type: Number, default: 1}
  }],
  news : {type: [String]}
})

signageSchema.pre('save', function (next) {
  const self = this
  if (self.isNew) {
    Signage.findOne({
      name       : self.name
    }, function (err: mongoose.CallbackError, dbSignage: SignageDocument | null) {
      if (err) {
        return next(err)
      } else if (dbSignage) {
        err = new Error('Signage setting with name "' + self.name + '" already exists!')
        return next(err)
      } else {
        return next()
      }
    })
  } else {
    return next()
  }
})

const roundSchema = new Schema({
  competition: {
    type    : ObjectId,
    ref     : 'Competition',
    required: true,
    index   : true
  },
  name       : {type: String, required: true}
})

roundSchema.pre('save', function (next) {
  const self = this
  if (self.isNew) {
    Round.findOne({
      competition: self.competition,
      name       : self.name,
      league     : (self as typeof self & { league?: string }).league
    }, function (err: mongoose.CallbackError, dbRound: RoundDocument | null) {
      if (err) {
        return next(err)
      } else if (dbRound) {
        err = new Error('Round with name "' + self.name + '" already exists!')
        return next(err)
      } else {
        return next()
      }
    })
  } else {
    return next()
  }
})

const technicalChallengeSchema = new Schema({
  challengeId: {type: ObjectId, required: false},
  competition: {
    type    : ObjectId,
    ref     : 'Competition',
    required: true,
    index   : true
  },
  team: {
    type    : ObjectId,
    ref     : 'Team',
    required: true,
    index   : true
  },
  score: {type: Number, default: 0},
})

const teamSchema = new Schema({
  competition: {
    type    : ObjectId,
    ref     : 'Competition',
    required: true,
    index   : true
  },
  name       : {type: String, required: true},
  league     : {type: String, enum: LEAGUES, required: true, index: true},
  inspected  : {type: Boolean, default: false},
  docPublic  : {type: Boolean, default: false},
  country    : {type: String, default: ""},
  checkin    : {type: Boolean, default: false},
  teamCode   : {type: String, default: ""},
  email      : {type: [String], default: [], select: false},
  members    : {
    type: new Schema([{
      name : {type: String, default: ''},
      birthDay: {type: Number, default: 0},
      agreement: {type: Boolean, default: false}
    }] as unknown as mongoose.SchemaDefinition<{ '0': { name: string; birthDay: number; agreement: boolean } }>),
    select: false
  },
  document   : {
    type: new Schema({
      deadline : {type: String, default: null},
      enabled  : {type: Boolean, default: true},
      public   : {type: Boolean, default: false},
      token    : {type: String, default: ''},
      answers  : {type: Map, of: String},
      penalty  : {type: Number, default: 0}
    }),
    select: false
  }
})

teamSchema.pre('deleteOne', function (next) {
  (require('./document') as typeof import('./document')).review.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./lineRun') as typeof import('./lineRun')).lineRun.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mazeRun') as typeof import('./mazeRun')).mazeRun.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./mail') as typeof import('./mail')).mail.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  (require('./survey') as typeof import('./survey')).surveyAnswer.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
  TechnicalChallenge.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
});

teamSchema.pre('deleteMany', function (next) {
  (require('./document') as typeof import('./document')).review.deleteMany({ team: this.getFilter()._id }, next);
  (require('./lineRun') as typeof import('./lineRun')).lineRun.deleteMany({ team: this.getFilter()._id }, next);
  (require('./mazeRun') as typeof import('./mazeRun')).mazeRun.deleteMany({ team: this.getFilter()._id }, next);
  (require('./mail') as typeof import('./mail')).mail.deleteMany({ team: this.getFilter()._id }, next);
  (require('./survey') as typeof import('./survey')).surveyAnswer.deleteMany({ team: this.getFilter()._id }, next);
  TechnicalChallenge.deleteMany({ team: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
});


const fieldSchema = new Schema({
  competition: {
    type    : ObjectId,
    ref     : 'Competition',
    required: true,
    index   : true
  },
  name       : {type: String, required: true}
})

fieldSchema.pre('save', function (next) {
  const self = this
  if (self.isNew) {
    Field.findOne({
      competition: self.competition,
      name       : self.name,
      league     : (self as typeof self & { league?: string }).league
    }, function (err: mongoose.CallbackError, dbField: FieldDocument | null) {
      if (err) {
        next(err)
      } else if (dbField) {
        err = new Error('Field with name "' + self.name + '" already exists!')
        next(err)
      } else {
        next()
      }
    })
  } else {
    next()
  }
})


const Competition = mongoose.model('Competition', competitionSchema)
export type CompetitionData = mongoose.InferSchemaType<typeof competitionSchema>;
export type CompetitionDocument = mongoose.HydratedDocument<CompetitionData>;
const Signage = mongoose.model('Signage', signageSchema)
export type SignageData = mongoose.InferSchemaType<typeof signageSchema>;
export type SignageDocument = mongoose.HydratedDocument<SignageData>;
const Round = mongoose.model('Round', roundSchema)
export type RoundData = mongoose.InferSchemaType<typeof roundSchema>;
export type RoundDocument = mongoose.HydratedDocument<RoundData>;
// The historical array-shaped subdocument definition exposes a '0' key. Keep its storage
// layout while avoiding Mongoose's untyped inference for this legacy schema.
export type TeamData = Omit<mongoose.InferSchemaType<typeof teamSchema>, 'members'> & {
  members?: { _id?: mongoose.Types.ObjectId; '0'?: {name: string; birthDay: number; agreement: boolean} };
};
const Team = mongoose.model<TeamData>('Team', teamSchema as unknown as mongoose.Schema<TeamData>)
export type TeamDocument = mongoose.HydratedDocument<TeamData>;
const Field = mongoose.model('Field', fieldSchema)
export type FieldData = mongoose.InferSchemaType<typeof fieldSchema>;
export type FieldDocument = mongoose.HydratedDocument<FieldData>;
const TechnicalChallenge = mongoose.model('TechnicalChallenge', technicalChallengeSchema)
export type TechnicalChallengeData = mongoose.InferSchemaType<typeof technicalChallengeSchema>;
export type TechnicalChallengeDocument = mongoose.HydratedDocument<TechnicalChallengeData>;


/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */






export { Competition as competition };

export { Signage as signage };

export { Round as round };

export { Team as team };

export { Field as field };

export { TechnicalChallenge as technicalChallenge };
