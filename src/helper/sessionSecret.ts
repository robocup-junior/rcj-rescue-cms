/**
 * The key the session cookies are signed with. SESSION_SECRET when it is set to one of its own;
 * otherwise a key made at random the first time and kept in the database, for every process and
 * every start after it. The key once written in process.env is public: whoever knows the key can
 * make the cookie of any session, so it is not taken.
 */
import crypto = require('crypto');
import mongoose = require('mongoose');
import { mainLogger as logger } from '../config/logger';

const PUBLIC_KEYS = ['rcjscoring'];

async function sessionSecret(): Promise<string> {
  const given = process.env.SESSION_SECRET;
  if (given && !PUBLIC_KEYS.includes(given)) return given;
  if (given) logger.warn('SESSION_SECRET is the key published with the app: a key of its own is used instead');

  if (mongoose.connection.readyState !== 1) {
    await new Promise<void>((resolve, reject) => {
      mongoose.connection.once('open', resolve);
      mongoose.connection.once('error', reject);
    });
  }
  // Made by whichever process comes first, the others take it
  const settings = mongoose.connection.db.collection<{ _id: string; value: string }>('settings');
  const { value } = await settings.findOneAndUpdate(
    { _id: 'sessionSecret' },
    { $setOnInsert: { value: crypto.randomBytes(48).toString('base64') } },
    { upsert: true, returnDocument: 'after' }
  );
  return value!.value;
}

const getSecret = Object.assign(sessionSecret, { PUBLIC_KEYS });
export = getSecret;
