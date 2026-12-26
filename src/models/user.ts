/**
 * <p>User schema</p>
 *
 * @module models/user
 */

/**
 * Mongoose ObjectId
 * @external ObjectId
 * @see {@link http://mongoosejs.com/docs/api.html#schema-objectid-js}
 */

/**
 * Javascript Date
 * @external Date
 * @see {@link http://www.w3schools.com/jsref/jsref_obj_date.asp}
 */

/**
 * @callback updatePasswordCb
 * @param {Error} err Error if someting went wrong, otherwise null.
 */

/**
 * @callback comparePasswordCb
 * @param {Boolean} res True or false if it matched
 */

/**
 * @callback generateInviteCb
 * @param {Error} err If there was an error, null if not
 * @param {Token} token The generated token, null if error
 */

import env = require('node-env-file');
env('process.env')

import { mainLogger as logger } from '../config/logger';
import mongoose = require('mongoose');
import type { UserData, UserMethods, UserModel, UserDocument } from '../helper/userTypes';
import crypto = require('../helper/crypto');
// validator for email and so on
import validator = require('validator');

import timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema
var ObjectId = Schema.Types.ObjectId

export const ACCESSLEVELS = {
  SUPERADMIN: 15,
  ADMIN     : 10,
  JUDGE     : 5,
  VIEW      : 1,
  NONE      : 0
}


export const ROLE = [
  "VIEW",
  "JUDGE",
  "INTERVIEW",
  "ADMIN"
]


/**
 *
 *@constructor
 *
 * @param {String} username - The username
 * @param {String} password - The password
 * @param {String} salt - The salt used, unique for every user
 * @param {Boolean} admin - If the user is admin or not
 */
var userSchema = new Schema<UserData, UserModel, UserMethods>({
  username       : {type: String, required: true, unique: true},
  password       : {type: String, required: true, select: false},
  email          : {type: String, required: false, select: false},
  salt           : {type: String, select: false},
  admin          : {type: Boolean, default: false}, // deprecated
  superDuperAdmin: {type: Boolean, default: false},
  competitions   : [{
    id         : {
      type    : ObjectId,
      ref     : 'Competition',
      required: true
    },
    accessLevel: {
      type   : Number,
      default: ACCESSLEVELS.NONE,
      min    : ACCESSLEVELS.NONE,
      max    : ACCESSLEVELS.SUPERADMIN,
      /*validate: {
       validator: function (l) {
       return ACCESSLEVELS.indexOf(l) != -1
       }
       }*/
    },
    role: { type: [String], enum: ROLE, default: [] }
  }]
  
});

/**
 * Method used for pre saving.
 *
 * @function pre
 * @this userSchema
 *
 */
userSchema.pre('save', function (next) {
  if (this.isNew || this.isModified("password")) {
    var user = this;
    crypto.hashPassword(user.password, function (err, hashedString) {
      if (err) return next(err);
      // The salt is in the hash
      user.salt = undefined;
      user.password = hashedString!;
      return next();
    })
  } else {
    return next()
  }
});

/**
 * Method used for updating the password. If you want to update the password use this metod, do not
 * use .save() method. Since it doesn't take care of salt and so on.
 *
 * @alias module:models/user.updatePassword
 * @this user
 * @param {String} password - The password you want
 * @param {updatePasswordCb} cb - The callback function
 */
userSchema.methods.updatePassword = function (this: UserDocument, password: string, cb: (error: Error | null) => void) {
  this.password = password;
  this.save(cb);
}

/**
 * Method used for checking if the password matches the user
 *
 * @alias module:models/user.updatePassword
 * @this user
 * @param {String} candidatePassword - The password you want to check
 * @param {comparePassword} cb - The callback function
 */
userSchema.methods.comparePassword = function (this: UserDocument, candidatePassword: string, cb: (match: boolean) => void) {
  const user = this;
  crypto.verifyPassword(user.password, user.salt, candidatePassword, function (match, old) {
    // A password kept as a hash of before is hashed anew, now that it is known
    if (match && old) {
      user.password = candidatePassword;
      user.save(function (err) {
        if (err) logger.error(err);
        return cb(true);
      });
      return;
    }
    return cb(match);
  })
}

userSchema.plugin(timestamps);
const User = mongoose.model<UserData, UserModel>('User', userSchema);

/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */
export const user = User;

//User.remove({}, function (err) {

var DefaultUser = new User({
  username       : process.env.dUsername,
  password       :  process.env.dPassword,
  admin          :  process.env.dAdmin,
  superDuperAdmin:  process.env.dSDAdmin,
  email: process.env.dEmail
});

// The password published with the app in process.env: it makes the account the first time, to be
// changed then; it never sets the password of the account again
const PUBLISHED_PASSWORD = 'adminpass';

User.findOne({username: DefaultUser.username}, function (err: Error | null, dbUser: UserDocument | null) {
  if (dbUser) {
    if (DefaultUser.password != null && DefaultUser.password !== PUBLISHED_PASSWORD) {
      dbUser.password = DefaultUser.password
    }
    dbUser.admin = DefaultUser.admin
    dbUser.superDuperAdmin = DefaultUser.superDuperAdmin
    dbUser.email = DefaultUser.email
    
    //logger.debug(dbUser)
    
    dbUser.save(function (err: Error | null) {
      if (err) {
        logger.error(err)
      }
    })
  } else {
    if (DefaultUser.password === PUBLISHED_PASSWORD) {
      logger.warn(`The account ${DefaultUser.username} is made with the password published with the app: change it on its page`)
    }
    DefaultUser.save(function (err) {
      if (err) {
        logger.error(err)
      }
      else {
        console.log("saved admin user for the first time, this will only get saved if it is a new installation");
      }
    });
  }
})
