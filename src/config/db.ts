/**
 * Created by rasmuse on 2015-03-04.
 *
 * Startup for db connection, set start parameters for this class
 *
 */
import mongoose = require('mongoose');
import { mainLogger as logger } from './logger';
import env = require('node-env-file');
env('process.env');

mongoose.Promise = global.Promise;
const options: mongoose.ConnectOptions & { useNewUrlParser: boolean; useUnifiedTopology: boolean } = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
};
mongoose.connect(process.env.DB_CONNECT_STR!, options);
export const db = mongoose.connection;

db.on('error', function (err: Error) {
    logger.error('connection error to db @ db.js', err);
});
db.once('open', function () {
    logger.info('connected to db @ db.js');
});
