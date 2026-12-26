/**
 * Created by rasmuse on 2015-02-26.
 * Logic for routing authed units and so on, to know more about this class
 * just visit http://passportjs.org/ and copy pasta
 */

//========================================================================
//                          Libraries
//========================================================================
import passport = require('passport');
import type { RequestHandler } from 'express';
import type { UserDocument } from '../helper/userTypes';
import { Strategy as LocalStrategy } from 'passport-local';
import userdb = require('../models/user');

//========================================================================
//                          Configuration
//========================================================================

// Creating a cookie for the user, it is just the id
passport.serializeUser(function (user: Express.User, done) {
  done(null, (user as UserDocument).id);
});

// Check the cookie
passport.deserializeUser(function (id: string, done) {
  userdb.user.findById(id).select('+email').exec(function (err, user) {
    done(err, user);
  });
});

// Strategy used for authenticating user
passport.use(new LocalStrategy(function (username, password, done) {

  userdb.user.findOne({username: username}, "+password +salt", function (err, user) {
    if (err) {
      return done(err);
    }
    if (!user) {
      return done(null, false, {message: 'Unknown user ' + username});
    }

    user.comparePassword(password, function (valid) {
      if (valid) {
        return done(null, user)
      }
      return done(null, false, {message: 'Invalid password'})
    });
  });
}));

//========================================================================
//                          Routing functions
//========================================================================

// middleware to check user is logged in
export const ensureAuthenticated: RequestHandler = function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  const now_access = req.originalUrl;
  res.redirect('/login?page=' + now_access);
}

// Whether the URL (of a redirect) is of a page of the site, wherever the site is: a path, with no
// host of its own (as //other.site/ and /\other.site/ have)
function isOfThisSite(url: string): boolean {
  const site = 'http://this-site.invalid';
  try {
    return url.startsWith('/') && new URL(url, site).origin === site;
  } catch (e) {
    return false;
  }
}

// check to see that user is not logged in, check for visiting /login
export const ensureNotAuthenticated: RequestHandler = function ensureNotAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    // Back to the page asked for before the login: only one of this site (not //other.site/...)
    const page = req.query.page;
    if (typeof page === 'string' && isOfThisSite(page)) return res.redirect(page);
    return res.redirect('/home');
  }
  next();
}

/* check for api authentication, same method as ensureAuthenticated - but return json.
 *  to use this correctly should be replaced by oauth2
 */
export const ensureLoginApi: RequestHandler = function ensureLogin(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(400).send("You need to be logged in to do this");
}

// Check for admin
export const ensureAdmin: RequestHandler = function ensureAdmin(req, res, next) {
  if (req.user && req.user.admin === true) {
    next();
  } else if (req.isAuthenticated()) {
    // Sending a logged-in user to /login would bounce straight back here
    res.redirect('/home/access_denied');
  } else {
    const now_access = req.originalUrl;
    res.redirect('/login?page=' + now_access);
  }
}

// Check for admin, json resp for api calls
export const ensureAdminApi: RequestHandler = function ensureAdminApi(req, res, next) {
  if (req.user && req.user.admin === true)
    next();
  else
    res.status(400).send("You need to be admin to do this");
}

// Check for super
export const ensureSuper: RequestHandler = function ensureSuper(req, res, next) {
  if (req.user && req.user.superDuperAdmin === true) {
    next();
  } else if (req.isAuthenticated()) {
    // Sending a logged-in user to /login would bounce straight back here
    res.redirect('/home/access_denied');
  } else {
    const now_access = req.originalUrl;
    res.redirect('/login?page=' + now_access);
  }
}

// Check for super, json resp for api calls
export const ensureSuperApi: RequestHandler = function ensureSuperApi(req, res, next) {
  if (req.user && req.user.superDuperAdmin === true)
    next();
  else
    res.status(400).send("You need to be 'superDuperAdmin' to do this");
}
