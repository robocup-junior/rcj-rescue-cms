import { before, after, test } from 'node:test';
import assert = require('node:assert/strict');
import fs = require('node:fs');
import path = require('node:path');
import { Module } from 'node:module';
import { Types } from 'mongoose';
import * as db from './helpers/db';
import { startApi, ApiHarness } from './helpers/api';

let users: typeof import('../models/user');
let competitions: typeof import('../models/competition');
let usersApi: ApiHarness;
let teamsApi: ApiHarness;
let surveyApi: ApiHarness;
let mazeApi: ApiHarness;
let rankingApi: ApiHarness;
let surveys: typeof import('../models/survey');
let competitionId: Types.ObjectId;
let userId: Types.ObjectId;
let originalQueueModule: NodeModule | undefined;
const queuePath = require.resolve('../queue/mailQueue');

before(async () => {
  await db.start();
  // These tests do not send mail; keep the unrelated worker independent of Redis.
  originalQueueModule = require.cache[queuePath];
  const queueModule = new Module(queuePath);
  queueModule.exports = { mailQueue: { add() { throw new Error('Unexpected notification'); } } };
  require.cache[queuePath] = queueModule;
  users = require('../models/user');
  competitions = require('../models/competition');
  const userRoutes: typeof import('../routes/api/users') = require('../routes/api/users');
  const teamRoutes: typeof import('../routes/api/teams') = require('../routes/api/teams');
  const surveyRoutes: typeof import('../routes/api/survey') = require('../routes/api/survey');
  surveys = require('../models/survey');
  const mazeRoutes: typeof import('../routes/api/mazeRuns') = require('../routes/api/mazeRuns');
  mazeApi = await startApi('/api/runs/maze', [mazeRoutes.public, mazeRoutes.private, mazeRoutes.admin]);
  mazeApi.setUser({ superDuperAdmin: true, admin: true });
  const rankingRoutes: typeof import('../routes/api/ranking') = require('../routes/api/ranking');
  rankingApi = await startApi('/api/ranking', [rankingRoutes.public, rankingRoutes.private, rankingRoutes.admin]);
  rankingApi.setUser({ superDuperAdmin: true, admin: true });
  surveyApi = await startApi('/api/survey', [surveyRoutes.public, surveyRoutes.private, surveyRoutes.admin]);
  usersApi = await startApi('/api/users', [userRoutes.private, userRoutes.admin, userRoutes.super]);
  teamsApi = await startApi('/api/teams', [teamRoutes.public, teamRoutes.private, teamRoutes.admin]);
  usersApi.setUser({ superDuperAdmin: true, admin: true });
  teamsApi.setUser({ superDuperAdmin: true, admin: true });
  const competition = await competitions.competition.create({ name: 'migration regression', leagues: [{league: 'Line', rule: '2026'}] });
  competitionId = competition._id;
  const account = await users.user.create({username: 'migration-regression', password: 'Migration-2026!'});
  userId = account._id;
});

after(async () => {
  await usersApi?.close();
  await teamsApi?.close();
  await surveyApi?.close();
  await mazeApi?.close();
  await rankingApi?.close();
  await db.stop();
  for (const directory of ['cabinet', 'documents', 'survey']) {
    if (competitionId) fs.rmSync(path.join(__dirname, '..', directory, String(competitionId)), { recursive: true, force: true });
  }
  if (originalQueueModule) require.cache[queuePath] = originalQueueModule;
  else delete require.cache[queuePath];
});

test('roles can be added, deduplicated and replaced without a shared loop variable', async () => {
  for (const roles of [['INTERVIEW', 'INTERVIEW'], ['ADMIN']]) {
    const response = await usersApi.request('PUT', `/api/users/${userId}/${competitionId}/role`, roles);
    assert.equal(response.status, 200, await response.text());
    const account = await users.user.findById(userId).lean().orFail();
    assert.equal(account.competitions.length, 1);
    assert.ok(account.competitions[0].id.equals(competitionId));
    assert.deepEqual(account.competitions[0].role, [...new Set(roles)]);
  }
});

test('an access level from a route parameter is stored as a number', async () => {
  const response = await usersApi.request('PUT', `/api/users/${userId}/${competitionId}/5`);
  assert.equal(response.status, 200, await response.text());
  const account = await users.user.findById(userId).lean().orFail();
  assert.equal(account.competitions[0].accessLevel, 5);
  assert.deepEqual(account.competitions[0].role, ['ADMIN']);
});

test('bulk team creation creates each upload directory and technical challenge record', async () => {
  const response = await teamsApi.request('POST', '/api/teams/bulk', [
    { name: 'Bulk A', league: 'Line', competition: String(competitionId) },
    { name: 'Bulk B', league: 'Line', competition: String(competitionId) },
  ]);
  assert.equal(response.status, 201, await response.text());
  const teams = await competitions.team.find({ competition: competitionId }).lean();
  assert.equal(teams.length, 2);
  for (const team of teams) {
    for (const directory of ['cabinet', 'documents']) {
      assert.ok(fs.statSync(path.join(__dirname, '..', directory, String(competitionId), String(team._id))).isDirectory());
    }
    assert.equal(await competitions.technicalChallenge.countDocuments({team: team._id}), 1);
  }
});

async function freshSurvey() {
  const token = String(new Types.ObjectId());
  const team = await competitions.team.create({ name: `Survey ${token}`, league: 'Line', competition: competitionId, document: {token} });
  const textId = `text-${token}`;
  const fileId = `file-${token}`;
  const survey = await surveys.survey.create({
    competition: competitionId, enable: true, league: ['Line'],
    open: new Date('2000-01-01'), deadline: new Date('2099-12-31'),
    questions: [{questionId: textId, type: 'input'}, {questionId: fileId, type: 'file'}],
  });
  return { team, survey, token, textId, fileId };
}

test('an unanswered questionnaire returns an empty array and accepts the first answer', async () => {
  const {team, survey, token, textId} = await freshSurvey();
  const endpoint = `/api/survey/answer/${team._id}/${token}/${survey._id}`;
  const empty = await surveyApi.request('GET', endpoint);
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), []);
  const submitted = await surveyApi.request('PUT', endpoint, [{questionId: textId, answer: 'Bright and roomy'}]);
  assert.equal(submitted.status, 201, await submitted.text());
  const saved = await surveys.surveyAnswer.findOne({team: team._id, survey: survey._id}).lean().orFail();
  assert.equal(saved.answer[0].answer, 'Bright and roomy');
});

test('the first questionnaire attachment creates an editable answer', async () => {
  const {team, survey, token, fileId} = await freshSurvey();
  const form = new FormData();
  form.set('file', new Blob(['first attachment'], {type: 'text/plain'}), 'first.txt');
  const response = await surveyApi.request('POST', `/api/survey/answer/${team._id}/${token}/${survey._id}/file/${fileId}`, form);
  assert.equal(response.status, 200, await response.text());
  const saved = await surveys.surveyAnswer.findOne({team: team._id, survey: survey._id}).lean().orFail();
  assert.equal(saved.fixed, false);
  assert.equal(saved.answer[0].answer, `${fileId}.txt`);
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'survey', String(competitionId), String(survey._id), String(team._id), fileId), 'utf8'), 'first attachment');
});

test('Maze team/status lookup validates the team ID and returns its matching run', async () => {
  const {mazeMap}: typeof import('../models/mazeMap') = require('../models/mazeMap');
  const {mazeRun}: typeof import('../models/mazeRun') = require('../models/mazeRun');
  const competition = await competitions.competition.create({name: 'maze lookup', leagues: [{league: 'Maze', rule: '2026'}]});
  const [team, round, field] = await Promise.all([
    competitions.team.create({name: 'Maze lookup team', league: 'Maze', competition: competition._id}),
    competitions.round.create({name: 'R1', competition: competition._id}),
    competitions.field.create({name: 'F1', competition: competition._id}),
  ]);
  const map = await mazeMap.create({
    name: 'Maze lookup map', competition: competition._id, league: 'Maze', finished: true,
    width: 1, length: 1, height: 1, startTile: {x: 1, y: 1, z: 0},
    cells: [{x: 1, y: 1, z: 0, tile: {victims: {top: 'None', right: 'None', bottom: 'None', left: 'None', floor: 'None'}}}],
  });
  const run = await mazeRun.create({competition: competition._id, team: team._id, round: round._id, field: field._id, map: map._id});
  const endpoint = `/api/runs/maze/find/team_status/${competition._id}`;
  const response = await mazeApi.request('GET', `${endpoint}/${team._id}/0`);
  assert.equal(response.status, 200, response.status === 200 ? undefined : await response.text());
  const matches: unknown = await response.json();
  assert.ok(Array.isArray(matches));
  assert.deepEqual(matches.map((value: unknown) => {
    assert.ok(value && typeof value === 'object' && '_id' in value);
    return value._id;
  }), [String(run._id)]);
  assert.equal((await mazeApi.request('GET', `${endpoint}/bad/0`)).status, 404);
});

test('document ranking returns 404 for a missing competition', async () => {
  const response = await rankingApi.request('GET', `/api/ranking/${new Types.ObjectId()}/Line/document`);
  assert.equal(response.status, 404);
  assert.equal(await response.text(), 'Could not find competition');
});
