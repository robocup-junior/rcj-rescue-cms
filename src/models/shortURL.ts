import mongoose = require('mongoose');
import validator = require('validator');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId

import { mainLogger as logger } from '../config/logger';


const shortURLSchema = new Schema({
  name       : {type: String, required: true},
  shorted    : {type: String, required: true},
  transfer   : {type: String, required: true}
})

shortURLSchema.pre('save', function (next) {
  const self = this
  if (self.isNew) {
    shortURL.findOne({
      shorted       : self.shorted
    }, function (err: mongoose.CallbackError, dbURL: ShortURLDocument | null) {
      if (err) {
        return next(err)
      } else if (dbURL) {
        err = new Error('URL shorting setting :"' + self.shorted + '" already exists!')
        return next(err)
      } else {
        return next()
      }
    })
  } else {
    return next()
  }
})




export const shortURL = mongoose.model('shortURL', shortURLSchema)
export type ShortURLData = mongoose.InferSchemaType<typeof shortURLSchema>;
export type ShortURLDocument = mongoose.HydratedDocument<ShortURLData>;


/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
