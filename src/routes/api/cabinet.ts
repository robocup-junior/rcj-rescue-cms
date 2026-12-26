import { requestAddress as getIP } from '../../helper/requestAddress';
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
import multer = require('multer');
import auth = require('../../helper/authLevels');
import fsOriginal = require('fs-extra');
let fs = fsOriginal;
import sanitize = require('sanitize-filename');
import gracefulFs = require('graceful-fs');

fs = gracefulFs.gracefulify(fs);
import mime = require('mime');
import { ACCESSLEVELS } from '../../models/user';

import competitiondb = require('../../models/competition');
const { LEAGUES } = competitiondb;

import dateformat = require('dateformat');
import readModule = require('fs-readdir-recursive');
let read = readModule;
import { mainLogger as logger } from '../../config/logger';
import escape = require('escape-html');
import mkdirp = require('mkdirp');
import access = require('../../helper/access');
import safePath = require('../../helper/safePath');

read = (gracefulFs.gracefulify as unknown as (value: typeof read) => typeof read)(read);

const S = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const N = 32;



function writeLog(req: express.Request, competitionId: string, teamId: string, message: string) {
  const output = `[${dateformat(new Date(), 'mm/dd/yy HH:MM:ss')}] ${getIP(
    req
  )} : ${message}\n`;
  fs.appendFile(
    safePath('documents', competitionId, teamId, 'log.txt'),
    output,
    (err) => {
      if (err) logger.error(err.message);
    }
  );
}

function returnFiles(res: express.Response, competition: string, folder: string){
  let path = safePath('cabinet', competition, folder);
  (fs.readdir as unknown as typeof import("node:fs").readdir)(path, { withFileTypes: true }, (err, dirents) => {
    // A cabinet nothing was put in yet may have no folder
    if (err && err.code == 'ENOENT') return res.send([]);
    if (err) {
      res.status(500).send({
        msg: 'Could not get file list'
      });
      return;
    }

    const d = [];
    for (const dirent of dirents) {
      if (!dirent.isDirectory()) {
        d.push({
          name: dirent.name,
          type: mime.getType(dirent.name)
        });
      }
    }
    res.send(d);
  });
}

publicRouter.get('/:competitionId/files/:teamId/:token/:folder', access.team({ staff: ACCESSLEVELS.ADMIN, inCompetition: 'params.competitionId' }), function (req, res, next) {
  const { competitionId } = req.params;
  const { teamId } = req.params;
  const { token } = req.params;
  let { folder } = req.params;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  let isTeam = false;
  if (ObjectId.isValid(folder)) {
    isTeam = true;
  }else{
    if (!LEAGUES.includes(folder)) {
      return next();
    }
  }

  if (auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){ // Admin check
    return returnFiles(res, competitionId, folder);
  }else{ //Token check
    if (!ObjectId.isValid(teamId)) {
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
        if(isTeam) folder = teamId;
        return returnFiles(res, competitionId, folder);
      }
    });
  }
});

function returnFile(req: express.Request, res: express.Response, competition: string, folder: string, fileName: string){
  let path = safePath('cabinet', competition, folder, sanitize(fileName));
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

    // Streaming Video
    let mimeType = mime.getType(path);
    if (mimeType != null && mimeType.includes('video')) {
      try {
        const fileSize = stat.size;
        const { range } = req.headers;

        if (range) {
          const parts = range.replace(/bytes=/, '').split('-');

          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

          const chunksize = end - start + 1;
          const file = fs.createReadStream(path, { start, end });
          file.on('error', function (err: Error) {
            logger.error(err.message);
          });
          const head = {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunksize,
            'Content-Type': mimeType,
          };

          res.writeHead(206, head);
          file.pipe(res);
          return;
        }
        const head = {
          'Content-Length': fileSize,
          'Content-Type': mimeType,
        };

        res.writeHead(200, head);
        fs.createReadStream(path).pipe(res);
        return;
      } catch (err) {
        logger.error(err);
      }
    } else {
      const stream = fs.createReadStream(path)
      stream.on('error', (error) => {
          res.statusCode = 500
          res.end('Cloud not make stream')
      })
      let head: import("node:http").OutgoingHttpHeaders = {}
      if(mimeType != null) {
        head['Content-Type'] = mimeType;
      }
      res.writeHead(200, head);
      stream.pipe(res);
    }
  });
}

publicRouter.get('/:competitionId/file/:teamId/:token/:folder/:file', access.team({ staff: ACCESSLEVELS.ADMIN, inCompetition: 'params.competitionId' }), function (req, res, next) {
  const { competitionId } = req.params;
  const { teamId } = req.params;
  const { token } = req.params;
  let { folder } = req.params;
  let { file } = req.params;
  folder = decodeURIComponent(folder);
  file = decodeURIComponent(file);

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  let isTeam = false;
  if (ObjectId.isValid(folder)) {
    isTeam = true;
  }else{
    if (!LEAGUES.includes(folder)) {
      return next();
    }
  }

  if (auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){ // Admin check
    return returnFile(req, res, competitionId, folder, file);
  }else{ //Token check
    if (!ObjectId.isValid(teamId)) {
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
        if(isTeam) folder = teamId;
        return returnFile(req, res, competitionId, folder, file);
      }
    });
  }
});

adminRouter.post('/:competitionId/upload/:folder', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
  const { competitionId } = req.params;
  const { folder } = req.params;

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  let isTeam = false;
  if (ObjectId.isValid(folder)) {
    isTeam = true;
  }else{
    if (!LEAGUES.includes(folder)) {
      return next();
    }
  }

  if (auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){ // Admin check
    const destination = safePath('cabinet', competitionId, folder);
    if (!fs.existsSync(destination)) {
      mkdirp.sync(destination);
    }
    const storage = multer.diskStorage({
      destination(req, file, callback) {
        callback(
          null,
          safePath('cabinet', competitionId, folder)
        );
      },
      filename(req, file, callback) {
        callback(null, file.originalname);
      },
    });

    const upload = multer({
      storage,
    }).single('file');

    upload(req, res, function (err: unknown) {
      if (err || !req.file) return res.status(400).send({ msg: "Could not upload the file" });
      res.status(200).send({
        msg: 'File is uploaded',
        fileName: req.file.filename
      });
    });
  }
});


adminRouter.delete('/:competitionId/file/:folder/:file', access.competition(ACCESSLEVELS.ADMIN, 'params.competitionId'), function (req, res, next) {
  const { competitionId } = req.params;
  let { folder } = req.params;
  let { file } = req.params;
  folder = decodeURIComponent(folder);
  file = decodeURIComponent(file);

  if (!ObjectId.isValid(competitionId)) {
    return next();
  }
  let isTeam = false;
  if (ObjectId.isValid(folder)) {
    isTeam = true;
  }else{
    if (!LEAGUES.includes(folder)) {
      return next();
    }
  }

  if (auth.authCompetition(req.user,competitionId,ACCESSLEVELS.ADMIN)){ // Admin check
    let path = safePath('cabinet', competitionId, folder, sanitize(file));
    fs.unlink(path, (err) => {
      if (err){
        return res.status(500).send({
          msg: 'Could not delete file',
          err: err.message,
        });
      }else{
        res.status(200).send({
          msg: 'File is deleted',
          fileName: file
        });
      }
    });
  }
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
