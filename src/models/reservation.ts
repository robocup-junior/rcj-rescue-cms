import mongoose = require('mongoose');
import validator = require('validator');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId
import competitiondb = require('./competition');
const {LEAGUES} = competitiondb;

import { mainLogger as logger } from '../config/logger';

const reservationSchema = new Schema({
  competition: {type: ObjectId, ref: 'Competition'},
  league: [{type: String, enum: LEAGUES}],
  team: [{type: ObjectId, ref: 'Team'}],
  i18n:[{
    language : {type: String, default: ''},
    name: {type: String, default: ''},
    description: {type: String, default: ""},
    myDescription: {type: String, default: ""},
  }],
  languages: [{
    language: {type: String, default: ''},
    enable: {type: Boolean, default: true}
  }],
  deadline: {type: Date, default: Date.now},
  enable: {type: Boolean, default: false},
  slot: [{
    slotId: {type: String, unique: true, sparse: true},
    start: {type: Date},
    duration: {type: Number, default: 15},
    max: {type: Number, default: 1},
    booked: [{type: ObjectId, ref: 'Team'}]
  }]
})


export const reservation = mongoose.model('reservation', reservationSchema)
export type ReservationData = mongoose.InferSchemaType<typeof reservationSchema>;
export type ReservationDocument = mongoose.HydratedDocument<ReservationData>;

/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
