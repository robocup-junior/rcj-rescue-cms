import type { Server as SocketServer } from 'socket.io';
import type { ApiError } from '../../shared/apiTypes';
//= =======================================================================
//                          Libraries
//= =======================================================================

import express = require('express');

const privateRouter = express.Router();
const adminRouter = express.Router();
import { Types } from 'mongoose';
const { ObjectId } = Types;
import fs = require('fs');
import sanitize = require('sanitize-filename');
import safePath = require('../../helper/safePath');
import competitiondb = require('../../models/competition');
import { mainLogger as logger } from '../../config/logger';
import mime = require('mime');
import multer = require('multer');
import access = require('../../helper/access');

const signagedb = competitiondb.signage;

let socketIo: SocketServer | null = null;

export const connectSocketIo = function (io: SocketServer) {
  socketIo = io;
};

privateRouter.get('/', access.loggedIn('the signage is of no competition'), function (req, res) {
  signagedb
    .find({})
    .lean()
    .exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get signage data',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

adminRouter.get('/contentList', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  let path = `${process.cwd()}/public/signage_content`;
  fs.readdir(path, { withFileTypes: true }, (err, dirents) => {
    if (err) {
      res.status(500).send({
        msg: 'Could not get file list'
      });
      return;
    }

    const d = [];
    for (const dirent of dirents) {
      if (!dirent.isDirectory()) {
        let type = mime.getType(dirent.name);
        if (type == "text/html") continue;
        d.push({
          name: dirent.name,
          path: `/signage_content/${encodeURIComponent(dirent.name)}`,
          type: type
        });
      }
    }
    res.send(d);
  });
});

// The names of the files of the signage contents of a type (by their extension), as JSON
function sendContentList(res: express.Response, extension: RegExp) {
  fs.readdir(`${process.cwd()}/public/signage_content`, { withFileTypes: true }, function (err: ApiError | null | undefined, dirents) {
    if (err) {
      return res.status(500).send({
        msg: 'Could not get file list'
      });
    }
    res.status(200).json(dirents.filter((dirent) => dirent.isFile() && extension.test(dirent.name)).map((dirent) => dirent.name));
  });
}

adminRouter.get('/contentList/img', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  sendContentList(res, /\.(jpg|jpeg|png|gif)$/);
});

adminRouter.get('/contentList/mov', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  sendContentList(res, /\.(mov|mp4|wmv|webm)$/);
});

adminRouter.post('/contentList/upload', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  const destination = `${process.cwd()}/public/signage_content`;
  fs.mkdirSync(destination, { recursive: true });
  const storage = multer.diskStorage({
    destination(req, file, callback) {
      callback(
        null,
        destination
      );
    },
    filename(req, file, callback) {
      // Only a name, in the folder (not ../...)
      callback(null, sanitize(file.originalname));
    },
  });

  const upload = multer({
    storage,
  }).single('file');

  upload(req, res, function (err: unknown) {
    if (err || !req.file) {
      return res.status(400).send({
        msg: 'Could not upload the file',
      });
    }
    res.status(200).send({
      msg: 'File is uploaded',
      fileName: req.file.filename
    });
  });
});


adminRouter.delete('/contentList/:file', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  let { file } = req.params;
  file = decodeURIComponent(file);

  let path = safePath('public/signage_content', sanitize(file));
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
});

privateRouter.get('/:id', access.loggedIn('the signage is of no competition'), function (req, res, next) {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    return next();
  }
  signagedb
    .findById(id)
    .lean()
    .exec(function (err: ApiError | null | undefined, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get signage setting info',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

privateRouter.post('/:id/refresh', access.loggedIn('the signage is of no competition'), function (req, res, next) {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    return next();
  }
  if (socketIo != null) {
    const date = new Date();
    logger.info(date);
    socketIo.sockets.in(`signage/${id}`).emit('time', date.getTime() + 5000);
    res.status(200).send({
      msg: 'Send refresh order',
      time: date.getTime() + 5000,
    });
    return;
  }
  res.status(400).send({
    msg: 'Socket server is now down',
  });
});

privateRouter.get('/:id/:cont', access.loggedIn('the signage is of no competition'), function (req, res, next) {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    return next();
  }
  signagedb
    .findById(id)
    .select(req.params.cont)
    .exec(function (err: ApiError | null | undefined, data) {
      if (data?.content != undefined) {
        let content: typeof data.content = [];
        for (let d of data.content) {
          let rep = d.repeat;
          if (rep == undefined) {
            rep = 1;
          }
          [...Array(rep)].map(() => content.push(d));
        }
        data.content = content;
      }      
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not get signage setting content',
          err: err.message,
        });
      } else {
        res.status(200).send(data);
      }
    });
});

adminRouter.post('/', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  const sig = req.body;

  new signagedb({
    name: sig.name,
    content: sig.content,
    news: sig.news,
  }).save(function (err: ApiError | null | undefined, data) {
    if (err) {
      logger.error(err);
      return res.status(400).send({
        msg: 'Error saving signage setting in db',
        err: err.message,
      });
    }
    // res.location("/api/runs/" + data._id)
    return res.status(201).send({
      err: 'New run has been saved',
      id: data._id,
    });
  });
});

adminRouter.put('/:id', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    return next();
  }

  const sig = req.body;

  signagedb.findById(id).exec(function (err: ApiError | null | undefined, dbSig) {
    if (err) {
      logger.error(err);
      res.status(400).send({
        msg: 'Could not get signage',
        err: err.message,
      });
    } else if (dbSig) {
      dbSig.name = sig.name;
      dbSig.content = sig.content;
      dbSig.news = sig.news;

      dbSig.save(function (err) {
        if (err) {
          logger.error(err);
          return res.status(400).send({
            err: err.message,
            msg: 'Could not save change',
          });
        }
        return res.status(200).send({
          msg: 'Saved change',
        });
      });
    }
  });
});

adminRouter.delete('/:id', access.anyAdmin('the signage is of no competition'), function (req, res, next) {
  const { id } = req.params;

  if (!ObjectId.isValid(id)) {
    return next();
  }

  signagedb.deleteOne(
    {
      _id: id,
    },
    function (err) {
      if (err) {
        logger.error(err);
        res.status(400).send({
          msg: 'Could not remove signage setting',
          err: err.message,
        });
      } else {
        res.status(200).send({
          msg: 'Signage setting has been removed!',
        });
      }
    }
  );
});

privateRouter.all('*', function (req, res, next) {
  next();
});
adminRouter.all('*', function (req, res, next) {
  next();
});

export { privateRouter as private };

export { adminRouter as admin };
