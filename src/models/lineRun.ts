import { parallel } from '../helper/parallel';
import type { LineReferences, PopulatedRunNames } from './runReferences';
"use strict"
import mongoose = require('mongoose');
import timestamps = require('mongoose-timestamp');
import validator = require('validator');
const Schema = mongoose.Schema
const ObjectId = Schema.Types.ObjectId
import async = require('async');

import competitiondb = require('./competition');
import lineMapdb = require('./lineMap');

import { mainLogger as logger } from '../config/logger';

import { LINE_LEAGUES } from './competition';

const VICTIM_TYPE = ["LIVE", "DEAD", "KIT"]
const ZONE_TYPE = ["RED", "GREEN"]

const lineRunSchema = new Schema({
  competition: {
    type    : ObjectId,
    ref     : 'Competition',
    required: true,
    index   : true
  },
  round             : {type: ObjectId, ref: 'Round', required: true, index: true},
  team              : {type: ObjectId, ref: 'Team', required: false, index: true},
  field             : {type: ObjectId, ref: 'Field', required: true, index: true},
  map               : {type: ObjectId, ref: 'LineMap', required: true, index: true},
  group             : {type: Number, min: 0},
  normalizationGroup: {type: String, index: true},
  adjustment        : {type: Number, default: 0, min: -100},

  tiles             : [{
    type: new Schema({
      scoredItems: [
        {
            item: {type: String, default: ""},
            scored: {type: Boolean, default: false},
            count: {type: Number, default: 1}
        }
      ]
    }),
    required: true
  }],
  LoPs              : {type: [Number], min: 0},
  evacuationLevel   : {
    type: Number, default: 1, validate: function (l: number) {
      return l == 1 || l == 2
    },
  },
  kitLevel   : {
    type: Number, default: 1, validate: function (l: number) {
      return l == 1 || l == 2
    },
  },
  exitBonus         : {type: Boolean, default: false},
  rescueOrder : [{
      victimType: {type: String, enum: VICTIM_TYPE},
      zoneType: {type: String, enum: ZONE_TYPE}
  }],
  score             : {type: Number, min: -1000, default: 0},
  raw_score         : {type: Number, min: -1000, default: 0},
  multiplier        : {type: Number, min: 1.0, default: 1.0},
  showedUp          : {type: Boolean, default: false},
  time              : {
    minutes: {type: Number, min: 0, max: 8, default: 0},
    seconds: {type: Number, min: 0, max: 59, default: 0},
  },
  status            : {type: Number, min: -1, default: 0},
  sign              : {
    captain   : {type: String, default: ""},
    referee   : {type: String, default: ""},
    referee_as: {type: String, default: ""}
  },
  started           : {type: Boolean, default: false, index: true},
  comment           : {type: String, default: ""},
  startTime         : {type: Number, default: 0},
  nl  : {
    liveVictim: [{
      found: {type: Boolean, default: false},
      identified: {type: Boolean, default: false}
    }],
    deadVictim: [{
      found: {type: Boolean, default: false},
      identified: {type: Boolean, default: false}
    }]
  },
  isNL: {type: Boolean, default: false}
});

lineRunSchema.pre('save', function (next) {
  const self = this

  lineMapdb.lineMap.findById(self.map, "name finished", function (err: mongoose.CallbackError, dbMap: import('./lineMap').LineMapDocument | null) {
    if (err) {
      return next(err)
    } else if (!dbMap) {
      return next(new Error('No map with that id!'))
    } else if (!dbMap.finished) {
      err = new Error('Map "' + dbMap.name + '" is not finished!')
      return next(err)
    } else {
      if (self.isNew) {
          if(self.team){
            LineRun.findOne({
              round: self.round,
              team : self.team
            }).populate<PopulatedRunNames>("round team").exec(function (err, dbRun) {
              if (err) {
                return next(err)
              } else if (dbRun) {
                err = new Error('Team "' + dbRun.team.name +
                                '" already has a run in round "' +
                                dbRun.round.name +
                                '"!')
                return next(err)
              } else {
                // Check that all references matches
                parallel<LineReferences>({
                    competition: function (callback) {
                      competitiondb.competition.findById(self.competition, function (err: mongoose.CallbackError, dbCompetition: import('./competition').CompetitionDocument | null) {
                        if (err) {
                          return callback(err)
                        } else if (!dbCompetition) {
                          return callback(new Error("No competition with that id!"))
                        } else {
                          return callback(null, dbCompetition)
                        }
                      })
                    },
                    round      : function (callback) {
                      competitiondb.round.findById(self.round, function (err: mongoose.CallbackError, dbRound: import('./competition').RoundDocument | null) {
                        if (err) {
                          return callback(err)
                        } else if (!dbRound) {
                          return callback(new Error("No round with that id!"))
                        } else {
                          return callback(null, dbRound)
                        }
                      })
                    },
                    team       : function (callback) {
                      competitiondb.team.findById(self.team, function (err: mongoose.CallbackError, dbTeam: import('./competition').TeamDocument | null) {
                        if (err) {
                          return callback(err)
                        } else if (!dbTeam) {
                          return callback(new Error("No team with that id!"))
                        } else {
                          return callback(null, dbTeam)
                        }
                      })
                    },
                    field      : function (callback) {
                      competitiondb.field.findById(self.field, function (err: mongoose.CallbackError, dbField: import('./competition').FieldDocument | null) {
                        if (err) {
                          return callback(err)
                        } else if (!dbField) {
                          return callback(new Error("No field with that id!"))
                        } else {
                          return callback(null, dbField)
                        }
                      })
                    },
                    map        : function (callback) {
                      lineMapdb.lineMap.findById(self.map, function (err: mongoose.CallbackError, dbMap: import('./lineMap').LineMapDocument | null) {
                        if (err) {
                          return callback(err)
                        } else if (!dbMap) {
                          return callback(new Error("No map with that id!"))
                        } else {
                          return callback(null, dbMap)
                        }
                      })
                    }
                  },
                  function (err, results) {
                    if (err) {
                      return next(err)
                    } else {
                      const competitionId = results.competition.id

                      if (results.round.competition != competitionId) {
                        return next(new Error("Round does not match competition!"))
                      }
                      if (results.team.competition != competitionId) {
                        return next(new Error("Team does not match competition!"))
                      }
                      if (LINE_LEAGUES.indexOf(results.team.league) == -1) {
                        return next(new Error("Team does not match league!"))
                      }
                      if (results.field.competition != competitionId) {
                        return next(new Error("Field does not match competition!"))
                      }
                      if (results.map.competition != competitionId) {
                        return next(new Error("Map does not match competition!"))
                      }

                      if(results.team.league == "LineNL"){
                        self.isNL = true;
                      }else{
                        self.isNL = false;
                      }
                      return next()
                    }
                  })
              }
            })
        }
        else{
          parallel<Omit<LineReferences, 'team'>>({
              competition: function (callback) {
                competitiondb.competition.findById(self.competition, function (err: mongoose.CallbackError, dbCompetition: import('./competition').CompetitionDocument | null) {
                  if (err) {
                    return callback(err)
                  } else if (!dbCompetition) {
                    return callback(new Error("No competition with that id!"))
                  } else {
                    return callback(null, dbCompetition)
                  }
                })
              },
              round      : function (callback) {
                competitiondb.round.findById(self.round, function (err: mongoose.CallbackError, dbRound: import('./competition').RoundDocument | null) {
                  if (err) {
                    return callback(err)
                  } else if (!dbRound) {
                    return callback(new Error("No round with that id!"))
                  } else {
                    return callback(null, dbRound)
                  }
                })
              },
              field      : function (callback) {
                competitiondb.field.findById(self.field, function (err: mongoose.CallbackError, dbField: import('./competition').FieldDocument | null) {
                  if (err) {
                    return callback(err)
                  } else if (!dbField) {
                    return callback(new Error("No field with that id!"))
                  } else {
                    return callback(null, dbField)
                  }
                })
              },
              map        : function (callback) {
                lineMapdb.lineMap.findById(self.map, function (err: mongoose.CallbackError, dbMap: import('./lineMap').LineMapDocument | null) {
                  if (err) {
                    return callback(err)
                  } else if (!dbMap) {
                    return callback(new Error("No map with that id!"))
                  } else {
                    return callback(null, dbMap)
                  }
                })
              }
            },
            function (err, results) {
              if (err) {
                return next(err)
              } else {
                const competitionId = results.competition.id

                if (results.round.competition != competitionId) {
                  return next(new Error("Round does not match competition!"))
                }
                if (results.field.competition != competitionId) {
                  return next(new Error("Field does not match competition!"))
                }
                if (results.map.competition != competitionId) {
                  return next(new Error("Map does not match competition!"))
                }

                return next()
              }
            })
        }
      } else {
        return next()
      }
    }
  })
})


lineRunSchema.plugin(timestamps)

const LineRun = mongoose.model<LineRunData>('LineRun', lineRunSchema as unknown as mongoose.Schema<LineRunData>)
// mongoose 6's inference treats a nested Schema array's `type`/`required` as data keys.
export type LineRunData = Omit<mongoose.InferSchemaType<typeof lineRunSchema>, 'tiles'> & { tiles: import('../helper/scoringTypes').LineScoreRun['tiles'] };
export type LineRunDocument = mongoose.HydratedDocument<LineRunData>;

/** Mongoose model {@link http://mongoosejs.com/docs/models.html} */

export { LineRun as lineRun };
