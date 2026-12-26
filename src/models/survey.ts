import mongoose = require('mongoose');
import validator = require('validator');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId
import competitiondb = require('./competition');
const {LEAGUES} = competitiondb;
const QUESTION_TYPES = ['explanationOnly', 'input', 'select', 'scale', 'file', 'teamVote'];

import { mainLogger as logger } from '../config/logger';


const surveySchema = new Schema({
  competition: {type: ObjectId, ref: 'Competition'},
  i18n:[{
    language : {type: String, default: ''},
    name: {type: String, default: ''},
    topDescription: {type: String, default: ""},
    myDescription: {type: String, default: ""},
  }],
  league: [{type: String, enum: LEAGUES}],
  team: [{type: ObjectId, ref: 'Team'}],
  open: {type: Date, default: Date.now},
  deadline: {type: Date, default: Date.now},
  enable: {type: Boolean, default: false},
  reEdit: {type: Boolean, default: false},
  languages: [{
    language: {type: String, default: ''},
    enable: {type: Boolean, default: true}
  }],
  questions: [{
    questionId: {type: String, unique: true},
    type: {type: String, enum: QUESTION_TYPES},
    scale: {
      least: {type: Number, default: 1},
      most: {type: Number, default: 5}
    },
    teamVote: {
      league: [{type: String, enum: LEAGUES}]
    },
    i18n:[{
      language : {type: String, default: ''},
      title: {type: String, default: ''},
      description: {type: String, default: ''},
      options: [{
        value: {type: String, default: ''},
        text: {type: String, default: ''}
      }]
    }]
  }]
})

surveySchema.pre('deleteOne', function (next) {
  surveyAnswer.deleteMany({ survey: (this as typeof this & { _id?: mongoose.Types.ObjectId })._id }, next);
});
surveySchema.pre('deleteMany', function (next) {
  surveyAnswer.deleteMany({ survey: this.getFilter()._id }, next);
});

const surveyAnswerSchema = new Schema({
  competition: {type: ObjectId, ref: 'Competition'},
  team: {type: ObjectId, ref: 'Team'},
  survey: {type: ObjectId, ref: 'survey'},
  answer:[{
    questionId: {type: String},
    answer: {type: String, default: null}
  }],
  fixed: {type: Boolean, default: false}
})


export const survey = mongoose.model('survey', surveySchema)
export type SurveyData = mongoose.InferSchemaType<typeof surveySchema>;
export type SurveyDocument = mongoose.HydratedDocument<SurveyData>;
export const surveyAnswer = mongoose.model('surveyAnswer', surveyAnswerSchema)
export type SurveyAnswerData = mongoose.InferSchemaType<typeof surveyAnswerSchema>;
export type SurveyAnswerDocument = mongoose.HydratedDocument<SurveyAnswerData>;


/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
