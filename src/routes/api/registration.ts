import { requestAddress as getIP } from '../../helper/requestAddress';
import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const publicRouter = express.Router();
const privateRouter = express.Router();
const adminRouter = express.Router();
import fs = require('fs');
import nodemailer = require('nodemailer');
import { htmlToText } from 'html-to-text';
import { randomToken } from '../../helper/crypto';
import { mainLogger as logger } from '../../config/logger';
import mailDb = require('../../models/mail');
import competitiondb = require('../../models/competition');
import { escapeRegExp, toLength, escape } from 'lodash';
import mkdirp = require('mkdirp');
import { mailQueue } from '../../queue/mailQueue';
import access = require('../../helper/access');
import safePath = require('../../helper/safePath');


const N = 32;

const TRANSPARENT_GIF_BUFFER = Buffer.from(
  'R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=',
  'base64'
);



// The values in the HTML of the mail as text (the team's name is the one it gave): escaped
function template(string: string, values: Record<string, string | undefined>){
  return string.replace(/\$\{(.*?)\}/g, function(all: string, key: string){
      return Object.prototype.hasOwnProperty.call(values, key) ? escape(values[key]) : "";
  });
}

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

publicRouter.post('/auth/:competitionId/:leagueId/:lang', access.anyone("the league's code checked, its guesses limited"), require('../../helper/guessLimits').registrationCode, function (req, res, next) {
  const { competitionId } = req.params;
  const { leagueId } = req.params;
  const { lang } = req.params;
  const {passCode} = req.body;
  const {mail} = req.body;

  competitiondb.competition
    .findById(competitionId)
    .select("name registration")
    .exec(function (err: ApiError | null | undefined, dbCompetition) {
      if (err || dbCompetition == null) {
        if (!err) err = { message: 'No competition found' };
          res.status(400).send({
            msg: 'Could not get competition',
            err: err.message,
          });
        } else if (dbCompetition) {
          const now = new Date();
          const timestamp = Math.floor(now.getTime() / 1000);
          let l = dbCompetition.registration.filter(r => r.league == leagueId && r.enable &&  r.deadline >= timestamp && r.passCode === String(passCode));
          if(l.length == 1){
            if(smtp == null){
              res.status(500).send({
                msg: 'Please check smtp parameters',
              });
              return;
            }
            
            const token = randomToken(N);
            const newMailAuth = new mailDb.mailAuth({
              competition: dbCompetition._id,
              league: leagueId,
              token: token,
              mail: mail
            });
  
            newMailAuth.save(function (err: ApiError | null | undefined, authData) {
              if (err) {
                logger.error(err);
              } else {
                const templateDir = `${safePath('templates', 'mail')}/`
                let fileName = "_Email Verification.html";
                if(lang == 'ja' && fs.existsSync(`${templateDir}_メール認証.html`)) fileName = "_メール認証.html";
                const path = `${templateDir}${fileName}`;

                fs.stat(path, (err, stat) => {
                  // Handle file not found
                  if (err !== null && err.code === 'ENOENT') {
                    res.status(404).send({
                      msg: 'Template file not found',
                    });
                    return;
                  }
                  fs.readFile(path, function (err: ApiError | null | undefined, data) {
                    let html = data.toString()
                      .replace(/\r?\n/g, '')
                      .replace(/<p><br><\/p>/g, '<br>')
                      .replace(/<\/p><p>/g, '<br>')
                      .replace(/<span class="ql-cursor">﻿<\/span>/, '');
                    let variable ={
                      "competitionName": dbCompetition.name,
                      "registrationURL": `${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/registration/${authData._id}/${token}`
                    }
                    html = template(html, variable);

                    const text = htmlToText(html, {
                      tags: { a: { options: { hideLinkHrefIfSameAsText: true } } },
                    });
                
                    const message = {
                      from: {
                        name: process.env.MAIL_SENDER || 'RoboCupJunior CMS',
                        address: process.env.MAIL_FROM!,
                      },
                      to: mail,
                      subject: `${fileName.slice( 0, -5 ).replace('_','')} [${dbCompetition.name}]`,
                      html: `<style type="text/css">p {margin:0; padding:0; margin-bottom:0;}</style>${html}`,
                      text,
                      replyTo: process.env.MAIL_REPLY || process.env.MAIL_FROM
                    };

                    try {
                      mailQueue.add('send',{message, mailDbID: null}, {attempts:3, backoff:10000});
                      return res.status(200).send({
                        msg: 'Queued',
                      });
                    } catch (e) {
                      logger.error(e);
                      return res.status(500).send({
                        msg: e,
                      });
                    } 
                  });
                }); 
              }
            });

            
          }else{
            return res.status(403).send({
              msg: 'Auth Error'
            });
          }
          
      }
    });
  
});



publicRouter.post('/reg/:authId/:token/:lang', access.anyone('the token mailed checked'), function (req, res, next) {
  const { authId } = req.params;
  const { token } = req.params;
  const { lang } = req.params;
  const {teamName} = req.body;
  const {region} = req.body;

  mailDb.mailAuth
    .findOne({
      _id: authId,
      token: token
    })
    .populate<{ competition: competitiondb.CompetitionDocument }>("competition")
    .exec(function (err: ApiError | null | undefined, authInfo) {
      if (err || authInfo == null) {
        if (!err) err = { message: 'No Auth info found' };
        return res.status(403).send({
          msg: 'Auth Error'
        });
      } else {
        authInfo.remove(function (err: ApiError | null | undefined, authData) {
          if (err) {
            logger.error(err);
          } else {
            const team_token = randomToken(N);
            const newTeam = new competitiondb.team({
              name: teamName,
              league: authInfo.league,
              competition: authInfo.competition._id,
              teamCode: "",
              country: region,
              document: {
                token: team_token,
                answers: [],
              },
              email: [authInfo.mail],
            });
    
            newTeam.save(function (err: ApiError | null | undefined, teamData) {
              if (err) {
                logger.error(err);
                res.status(400).send({
                  msg: 'Error creating team',
                  err: err.message,
                });
              } else {
                let path = safePath('documents', authInfo.competition._id, teamData._id);
                mkdirp.sync(path);
                path = safePath('cabinet', authInfo.competition._id, teamData._id);
                mkdirp.sync(path);

                //Send mail
                if(smtp == null){
                  res.status(500).send({
                    msg: 'Please check smtp parameters',
                  });
                  return;
                }
                const templateDir = `${safePath('templates', 'mail')}/`
                let fileName = "_Team registration completed.html";
                if(lang == 'ja' && fs.existsSync(`${templateDir}_チーム登録完了.html`)) fileName = "_チーム登録完了.html";
                path = `${templateDir}${fileName}`;
                fs.stat(path, (err, stat) => {
                  // Handle file not found
                  if (err !== null && err.code === 'ENOENT') {
                    res.status(404).send({
                      msg: 'Template file not found',
                    });
                    return;
                  }
                  fs.readFile(path, function (err: ApiError | null | undefined, data) {
                    let html = data.toString()
                      .replace(/\r?\n/g, '')
                      .replace(/<p><br><\/p>/g, '<br>')
                      .replace(/<\/p><p>/g, '<br>')
                      .replace(/<span class="ql-cursor">﻿<\/span>/, '');
                    let variable ={
                      "teamName": teamName,
                      "competitionName": authInfo.competition.name,
                      "mypageUrl": `${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/mypage/${teamData._id}/${team_token}`,
                      "documentUrl": `${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/document/${teamData._id}/${team_token}`
                    }
                    html = template(html, variable);

                    let html4text = html;
                    const regexpHref = /(href=)["|'](.*?)["|']+/g;

                    const mailId = randomToken(N);

                    let match;
                    let replacedURL = [];
                    while ((match = regexpHref.exec(html)) !== null) {
                      if (match[2].indexOf('/api/mail/click/') == -1) {
                        let Mtoken = randomToken(N / 4);
                
                        html = html.replace(
                          new RegExp(escapeRegExp(match[0]), 'g'),
                          `href="${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/api/mail/click/${mailId}/${Mtoken}"`
                        );
                        html4text = html4text.replace(
                          new RegExp(escapeRegExp(match[2]), 'g'),
                          `${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/api/mail/click/${mailId}/${Mtoken}`
                        );
                
                        const tmp = {
                          token: Mtoken,
                          url: match[2],
                        };
                        replacedURL.push(tmp);
                      }
                    }
                
                    const text = htmlToText(html4text, {
                      tags: { a: { options: { hideLinkHrefIfSameAsText: true } } },
                    });

                    html = `<style type="text/css">p {margin:0; padding:0; margin-bottom:0;}</style>${html}<img src="${process.env.CMS_PROTOCOL}://${process.env.CMS_HOSTNAME}/api/mail/open/${mailId}"/>`;
                
                    const message = {
                      from: {
                        name: process.env.MAIL_SENDER || 'RoboCupJunior CMS',
                        address: process.env.MAIL_FROM!,
                      },
                      to: authInfo.mail,
                      subject: `${fileName.slice( 0, -5 ).replace('_','')} [${authInfo.competition.name}]`,
                      html,
                      text,
                      replyTo: process.env.MAIL_REPLY || process.env.MAIL_FROM
                    };

                    try {
                      const now = Math.floor(new Date().getTime() / 1000);     
                      const newMail = new mailDb.mail({
                        competition: teamData.competition,
                        team: teamData._id,
                        mailId,
                        messageId: null,
                        time: now,
                        to: authInfo.mail,
                        subject: `${fileName.slice( 0, -5 ).replace('_','')} [${authInfo.competition.name}]`,
                        html,
                        plain: text,
                        status: 0,
                        events: [
                          {
                            time: now,
                            event: '== Email has been added to the queue. ==',
                            user: getIP(req),
                          },
                        ],
                        replacedURL,
                      });
                      newMail.save(function (err: ApiError | null | undefined, data) {
                        if (err) {
                          logger.error(err);
                          return res.status(500).send({
                            msg: err.message,
                          });
                        } else {
                          mailQueue.add('send',{message, mailDbID: data._id}, {attempts:3, backoff:10000});
                          return res.status(200).send({
                            msg: 'Emails sent',
                          });
                        }
                      });
                    } catch (e) {
                      logger.error(e);
                      return res.status(500).send({
                        msg: e,
                      });
                    } 
                  });
                });
              }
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
