import mongoose = require('mongoose');
import validator = require('validator');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId
import competitiondb = require('./competition');
const {LEAGUES} = competitiondb;

import { mainLogger as logger } from '../config/logger';


const mailSchema = new Schema({
  competition: {type: ObjectId, ref: 'Competition'},
  team: {type: ObjectId, ref: 'Team'},
  // or, for a mail to the competition's staff, the user
  user: {type: ObjectId, ref: 'User'},
  mailId: {type: String},
  messageId: {type: String},
  time: {type: Number},
  reservation: {type: Boolean, default:false},
  to: [{type: String}],
  subject: {type: String},
  html: {type: String, select: false},
  plain: {type: String, select: false},
  status: {type: Number},
  events: {
    type: [ new Schema({
      time: {type: Number},
      event: {type: String},
      user: {type: String}
    })],
    default: [],
    select: false
  },
  replacedURL: {
    type:[new Schema({
      token: {type: String},
      url: {type: String}
    })],
    default: [],
    select: false
  }
})


// A competition's sent mails listed, and a mail found by its id when it is opened or its link clicked
mailSchema.index({ competition: 1 })
mailSchema.index({ mailId: 1 })

const mailAuthSchema = new Schema({
  competition: {type: ObjectId, ref: 'Competition'},
  token: {type: String},
  league: {type: String, enum: LEAGUES},
  mail: {type: String},
  createdAt: {type: Date, expires: 1800, default: Date.now}
})

export const mail = mongoose.model('mail', mailSchema)
export type MailData = mongoose.InferSchemaType<typeof mailSchema>;
export type MailDocument = mongoose.HydratedDocument<MailData>;
export const mailAuth = mongoose.model('mailAuth', mailAuthSchema)
export type MailAuthData = mongoose.InferSchemaType<typeof mailAuthSchema>;
export type MailAuthDocument = mongoose.HydratedDocument<MailAuthData>;



/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
