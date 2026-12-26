import type { BackupState, BackupRequest, RestoreRequest, BackupRecord } from './jobTypes';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
type CallbackBulkWrite = (this: unknown, operations: RestoreWrite[], callback: (error?: Error | null) => void) => void;
type RestoreWrite = { updateOne: { filter: Record<string, unknown>; update: unknown; upsert: boolean } } | { deleteOne: { filter: Record<string, unknown> } };
import Queue = require('bull');
import fs = require('fs-extra');
import onezip = require('onezip');
import archiver = require('archiver');
import rimraf = require('rimraf');
import chmodr = require('chmodr');
import competitiondb = require('../models/competition');
import lineMapDb = require('../models/lineMap');
import lineRunDb = require('../models/lineRun');
import mazeMapDb = require('../models/mazeMap');
import mazeRunDb = require('../models/mazeRun');
import simRunDb = require('../models/simRun');
import documentDb = require('../models/document');
import mailDb = require('../models/mail');
import reservationDb = require('../models/reservation');
import surveyDb = require('../models/survey');
import userdb = require('../models/user');
const base_tmp_path = `${__dirname}/../tmp/`;
import { ACCESSLEVELS } from '../models/user';
import auth = require('../helper/authLevels');
import { mainLogger as logger } from '../config/logger';
import glob = require('glob');
import path = require('path');

const Bversion = "25.0";

const b_interval = Number(process.env.BACKUP_INTERVAL_HOUR);
const b_keep = Number(process.env.BACKUP_KEEP_VERSION);

export const backupQueue = new Queue<BackupState>('backup', {
  redis: {port: process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : undefined, host: process.env.REDIS_HOST},
  // The queues of another app on the same Redis (the e2e tests') kept apart
  prefix: process.env.QUEUE_PREFIX || 'bull',
  limiter: {
    max: 1,
    duration: 10000
  }
});

backupQueue.obliterate({ force: true });

backupQueue.process('backup', function(job, done){
  const {competitionId, fullBackup, mode} = job.data as BackupRequest;
  const folderName = Math.floor( new Date().getTime() / 1000 );
  let prefix = "";
  if (mode == 'auto') prefix += "AUTO_";
  if (fullBackup) prefix += "FULL_"
  const folderPathTmp = `./backupTmp/${prefix}${folderName}`;
  const dstPath = `./backup/${competitionId}/${prefix}${folderName}.cms`;
  fs.mkdirsSync(folderPathTmp);
  fs.mkdirsSync(path.dirname(dstPath));

  let jobProgress = 0;
  const maxCount = 21;
  let outputCount = 0;
  job.progress(0);
  job.update({
    competitionId,
    folderName
  });

  fs.writeFile(`${folderPathTmp}/version.json`,JSON.stringify({ version: Bversion }), (err) => {
    if(err){
      done(new Error(String(err)));
    }else{
      outputCount ++;
      jobProgress += 50/maxCount;
      job.progress(Math.floor(jobProgress));
      if(outputCount == maxCount){
        makeZip(job, done, dstPath, folderPathTmp);
      }
    }
  });

  function backupDir(source: string, dest: string) {
    if (fs.existsSync(source)) {
      // Copy Mail Attachment Folder
      fs.copy(source, dest, (err) => {
        if(err){
          done(new Error(String(err)));
        }else{
          outputCount ++;
          jobProgress += 50/maxCount;
          job.progress(Math.floor(jobProgress));
          if(outputCount == maxCount){
            makeZip(job, done, dstPath, folderPathTmp);
          }
        }
      });
    } else {
      outputCount ++;
      jobProgress += 50/maxCount;
      job.progress(Math.floor(jobProgress));
      if(outputCount == maxCount){
        makeZip(job, done, dstPath, folderPathTmp);
      }
    }
  }

  if (fullBackup) {
    backupDir(`./documents/${competitionId}`, `${folderPathTmp}/documents`);
    backupDir(`./cabinet/${competitionId}`, `${folderPathTmp}/cabinet`);
    backupDir(`./survey/${competitionId}`, `${folderPathTmp}/survey`);
    backupDir(`./mailAttachment/${competitionId}`, `${folderPathTmp}/mailAttachment`);
  } else {
    outputCount += 4;
  }

  //Competition data
  competitiondb.competition
  .find({'_id': competitionId})
  .select('name rule logo bkColor color message description ranking documents registration consentForm leagues')
  .lean()
  .exec(function (err, data) {
    if (err) {
      done(new Error(String(err)));
    } else {
      fs.writeFile(`${folderPathTmp}/competition.json`, JSON.stringify(data), (err) => {
        if(err){
          done(new Error(String(err)));
        }else{
          outputCount ++;
          jobProgress += 50/maxCount;
          job.progress(Math.floor(jobProgress));
          if(outputCount == maxCount){
            makeZip(job, done, dstPath, folderPathTmp);
          }
        }
      });
    }
  });

  //User data
  userdb.user
  .find()
  .lean()
  .exec(function (err, data) {
    if (err) {
      done(new Error(String(err)));
    } else {
      let users = data.filter(d => 
        d.superDuperAdmin ||
        d.competitions.some(dd => 
          dd.id.toString() == competitionId && (dd.accessLevel > 0 || dd.role && dd.role.length > 0)
        )
      ).map (d => { // Only keep own competition access
        return {
          _id: d._id,
          username: d.username,
          password: d.password,
          salt: d.salt,
          email: d.email,
          admin: d.admin,
          superDuperAdmin: d.superDuperAdmin,
          competitions: d.competitions.filter(dd => dd.id.toString() == competitionId)
        }
      })
      fs.writeFile(`${folderPathTmp}/users.json`, JSON.stringify(users), (err) => {
        if(err){
          done(new Error(String(err)));
        }else{
          outputCount ++;
          jobProgress += 50/maxCount;
          job.progress(Math.floor(jobProgress));
          if(outputCount == maxCount){
            makeZip(job, done, dstPath, folderPathTmp);
          }
        }
      });
    }
  });

  function backup<T extends { competition?: unknown }>(file: string, Model: Model<T>){
    Model
    .find({'competition': competitionId} as import('mongoose').FilterQuery<T>)
    .lean()
    .select(Object.keys((Model.schema as typeof Model.schema & { tree: Record<string, unknown> }).tree))
    .exec(function (err, data) {
      if (err) {
        done(new Error(String(err)));
      } else {
        fs.writeFile(`${folderPathTmp}/${file}.json`, JSON.stringify(data), (err) => {
          if(err){
            done(new Error(String(err)));
          }else{
            outputCount ++;
            jobProgress += 50/maxCount;
            job.progress(Math.floor(jobProgress));
            if(outputCount == maxCount){
              makeZip(job, done, dstPath, folderPathTmp);
            }
          }
        });
      }
    });
  }
  
  backup('round', competitiondb.round);
  backup('team', competitiondb.team);
  backup('field', competitiondb.field);
  backup('technicalChallenge', competitiondb.technicalChallenge);
  backup('review', documentDb.review);
  backup('lineMap', lineMapDb.lineMap);
  backup('lineRun', lineRunDb.lineRun);
  backup('mazeMap', mazeMapDb.mazeMap);
  backup('mazeRun', mazeRunDb.mazeRun);
  backup('simRun', simRunDb.simRun);
  backup('mail', mailDb.mail);
  backup('reservation', reservationDb.reservation);
  backup('survey', surveyDb.survey);
  backup('surveyAnswer', surveyDb.surveyAnswer);             
});

function makeZip(job: Queue.Job<BackupState>, done: Queue.DoneCallback, dstPath: string, folderPathTmp: string) {
  let firstProgress = job.progress() as number;
  const output = fs.createWriteStream(dstPath);
  const archive = archiver('zip', {
    zlib: { level: 0 }, // Sets the compression level.
  });

  archive.on("progress", (progress) => {
    job.progress(Math.floor(firstProgress + (progress.fs.processedBytes / progress.fs.totalBytes) * (100 - firstProgress)));
  })

  output.on('close', function () {
    rimraf(folderPathTmp, (err) => {
      if(err){
        done(new Error(String(err)));
      }else{
        job.progress(100);
        done();
      }
    });
  });

  archive.pipe(output);
  archive.directory(folderPathTmp, false);
  archive.finalize();
}


function cleanup(job: Queue.Job<BackupState>){
  if(job.name == 'backup'){
    if (b_keep && b_keep != 0) {
      glob.glob(`./backup/${job.data.competitionId}/_*.cms`, function(err, files){
        files = files.slice(0, b_keep * -1);
        for(let f of files) {
          fs.unlinkSync(f);
        }   
      });
    }
  }else if(job.name == 'restore'){
    rimraf(`./tmp/uploads/${job.data.folder}`, function (err: import('mongoose').CallbackError | undefined) {
    });
    fs.unlink(`./tmp/uploads/${job.data.folder}.zip`, function (err: import('mongoose').CallbackError | undefined) {
    });
  }
}

backupQueue.on('completed', function(job, result) {
  cleanup(job);
});

// A restore refused leaves nothing of what was given behind either
backupQueue.on('failed', function(job) {
  if (job.name == 'restore') cleanup(job);
});

backupQueue.on('failed', function(job, err) {
  cleanup(job);
});


backupQueue.process('restore', function(job, done){
  job.progress(1);
  const {folder, user} = job.data as RestoreRequest;
  const maxCount = 21;

  const extract = onezip.extract(`./tmp/uploads/${folder}.zip`, `./tmp/uploads/${folder}`);

  extract.on('progress', (percent) => {
    job.progress(Math.floor((percent/100) * 50));
  });

  extract.on('error', (error) => {
    done(new Error(String(error)));
  });

  extract.on('end', async () => {
    job.progress(50);
    let jobProgress = 50;

    const version = JSON.parse(
      fs.readFileSync(
        `${base_tmp_path}uploads/${folder}/version.json`,
        'utf8'
      )
    );
    if (version.version != Bversion) {
      done(new Error(`It is expected that the backup data is Version: ${Bversion}, but the file entered is Version: ${version.version}.`));
    }else{
      let updated = 0;
      jobProgress += 50/maxCount;
      job.progress(Math.floor(jobProgress));

      //Competition
      const competition = JSON.parse(
        fs.readFileSync(
          `${base_tmp_path}uploads/${folder}/competition.json`,
          'utf8'
        )
      );
      // A competition of the backup's own, which the user may restore: a new one, or one the user
      // administers (its id goes into the folders' paths as well)
      const competitionId = String(competition[0] && competition[0]._id);
      if (!/^[0-9a-f]{24}$/.test(competitionId)) {
        return done(new Error('The backup has no competition'));
      }
      if (await competitiondb.competition.exists({ _id: competitionId }) && !auth.authCompetition(user, competitionId, ACCESSLEVELS.ADMIN)) {
        return done(new Error('The competition of the backup is one you do not administer'));
      }
      job.update({
        folder,
        user,
        competitionId: competition[0]._id
      });
      competitiondb.competition.updateOne(
        { _id: competition[0]._id },
        competition[0],
        { upsert: true },
        function (err: import('mongoose').CallbackError | undefined) {
          if (err) {
            done(new Error(String(err)));
          } else {
            updated ++;
            jobProgress += 50/maxCount;
            job.progress(Math.floor(jobProgress));
            if(updated == maxCount){
              job.progress(100);
              done();
            }
          }
        }
      );

      async function restore<T>(fileName: string, Model: Model<T>){
        let path = `${base_tmp_path}uploads/${folder}/${fileName}.json`
        if (fs.existsSync(path)) {
          const json: BackupRecord[] = JSON.parse(
            fs.readFileSync(
              path,
              'utf8'
            )
          );
          const bulkOps = await json.reduce<Promise<RestoreWrite[]>>(async (accumulator, currentValue) => {
            const operations = await accumulator;
            if (fileName != "users") {
              // Only the competition's own, and nothing of another competition taken over
              if (String(currentValue.competition) !== competitionId) return operations;
              const stored = await Model.findById(currentValue._id).select('competition').lean<{ competition?: unknown } | null>().exec();
              if (stored && String(stored.competition) !== competitionId) return operations;
            } else {
              // The users of the competition, with their rights in it only, and none made a super admin
              currentValue.competitions = (currentValue.competitions || []).filter((c) => String(c.id) === competitionId);
              currentValue.superDuperAdmin = false;
              // Not over an account of another name that has its id
              const sameId = await userdb.user.findById(currentValue._id).select('username').lean().exec();
              if (sameId && sameId.username !== currentValue.username) return operations;
            }
            if (fileName == "users") {
              let exist = await userdb.user.findOne({username: currentValue.username}).exec();
              if (exist && exist._id.toString() == currentValue._id) {
                console.log(`Found the user: ${currentValue.username}, update competition access level`);
                exist.competitions = exist.competitions.filter(c => c != null && c.id != null);
                if(exist.competitions.some(c => c.id.toString() == competition[0]._id)){
                  for(let c of exist.competitions){
                    if(c.id.toString() == competition[0]._id) {
                      console.log(`Updated existing competition access level.`);
                      let competitionAccess = currentValue.competitions!.find(cc => cc.id.toString() == competition[0]._id);
                      if (competitionAccess) {
                        c.accessLevel = competitionAccess.accessLevel;
                        c.role = competitionAccess.role;
                      } else {
                        accumulator;
                      }
                    }
                  }
                } else {
                  console.log(`Added new competition access level.`);
                  if (currentValue.competitions![0]) exist.competitions.push({ ...currentValue.competitions![0], id: new Types.ObjectId(currentValue.competitions![0].id) });
                }
                operations.push(
                  {
                    updateOne: {
                        filter: {_id: currentValue._id},
                        update: {
                          competitions: exist.competitions
                        }, 
                        upsert: true
                    }
                  }
                );
                return operations;
              } else if (exist && exist._id.toString() != currentValue._id) {
                console.log(`Found the user: ${currentValue.username}, but the ID is different, add prefix to username then register as new user.`);
                currentValue.username = `${currentValue.username}_restored_${Math.floor( new Date().getTime() / 1000 )}`;
              }
            }
            operations.push(
              {
                updateOne: {
                    filter: {_id: currentValue._id},
                    update: currentValue,
                    upsert: true
                }
              }
            );
            return operations;
          }, Promise.resolve([]));

          // (all of it left out, there is nothing to write)
          if (bulkOps.length == 0) bulkOps.push({ deleteOne: { filter: { _id: null } } });
          // Backup JSON uses serialized ids and heterogeneous schema fields; Mongoose casts them.
          (Model.bulkWrite as unknown as CallbackBulkWrite).call(Model, bulkOps,
            function (err: import('mongoose').CallbackError | undefined) {
              if (err) {
                done(new Error(String(err)));
              } else {
                updated ++;
                jobProgress += 50/maxCount;
                job.progress(Math.floor(jobProgress));
                if(updated == maxCount){
                  job.progress(100);
                  done();
                }
              }
            }
          );
        } else {
          updated ++;
          jobProgress += 50/maxCount;
          job.progress(Math.floor(jobProgress));
          if(updated == maxCount){
            job.progress(100);
            done();
          }
        }
      }

      restore('team', competitiondb.team);
      restore('field', competitiondb.field);
      restore('round', competitiondb.round);
      restore('technicalChallenge', competitiondb.technicalChallenge);
      restore('lineMap', lineMapDb.lineMap);
      restore('lineRun', lineRunDb.lineRun);
      restore('mazeMap', mazeMapDb.mazeMap);
      restore('mazeRun', mazeRunDb.mazeRun);
      restore('simRun', simRunDb.simRun);
      restore('mail', mailDb.mail);
      restore('reservation', reservationDb.reservation);
      restore('review', documentDb.review);
      restore('survey', surveyDb.survey);
      restore('surveyAnswer', surveyDb.surveyAnswer);
      restore('users', userdb.user);

      function restoreDir(source: string, dest: string) {
        if (fs.existsSync(source)) {
          fs.copy(source, dest, (err) => {
            chmodr(
              dest,
              0o777,
              (err) => {
                if (err) {
                  done(new Error(String(err)));
                }else{
                  updated ++;
                  jobProgress += 50/maxCount;
                  job.progress(Math.floor(jobProgress));
                  if(updated == maxCount){
                    job.progress(100);
                    done();
                  }
                }
              }
            );
          });
        } else {
          updated ++;
          jobProgress += 50/maxCount;
          job.progress(Math.floor(jobProgress));
          if(updated == maxCount){
            job.progress(100);
            done();
          }
        }
      }

      restoreDir(`${base_tmp_path}uploads/${folder}/documents`, `${__dirname}/../documents/${competition[0]._id}`);
      restoreDir(`${base_tmp_path}uploads/${folder}/cabinet`, `${__dirname}/../cabinet/${competition[0]._id}`);
      restoreDir(`${base_tmp_path}uploads/${folder}/survey`, `${__dirname}/../survey/${competition[0]._id}`);
      restoreDir(`${base_tmp_path}uploads/${folder}/mailAttachment`, `${__dirname}/../mailAttachment/${competition[0]._id}`);
      
      userdb.user.findById(user._id).exec(function (err, dbUser) {
        if (err) {
          logger.error(err);
        } else if (dbUser) {
          if(dbUser.competitions.some(c => c.id == competition[0]._id)){
            for(let c of dbUser.competitions){
              if(c.id == competition[0]._id) c.accessLevel = ACCESSLEVELS.ADMIN;
            }
            dbUser.save(function (err: import('mongoose').CallbackError | undefined) {
              if (err) {
                logger.error(err);
              }else{
                updated ++;
                jobProgress += 50/maxCount;
                job.progress(Math.floor(jobProgress));
                if(updated == maxCount){
                  job.progress(100);
                  done();
                }
              }
            });
          }else{
            const newData = {
              role: [],
              id: competition[0]._id,
              accessLevel: ACCESSLEVELS.ADMIN,
            };
            dbUser.competitions.push(newData);
  
            dbUser.save(function (err: import('mongoose').CallbackError | undefined) {
              if (err) {
                logger.error(err);
              }else{
                updated ++;
                jobProgress += 50/maxCount;
                job.progress(Math.floor(jobProgress));
                if(updated == maxCount){
                  job.progress(100);
                  done();
                }
              }
            });
          }
        }
      });
    }
  });
});


// Backup competitions in interval
if (b_interval && b_interval != 0) {
    setInterval(() => {
        competitiondb.competition
          .find()
          .select("_id")
          .lean()
          .exec(async function (err, data) {
            for (let d of data) {
              backupQueue.add('backup',{
                'competitionId': d._id,
                'fullBackup': false,
                'mode': 'auto'
              });
            }
          });
    }, 1000 * 3600 * b_interval);
}