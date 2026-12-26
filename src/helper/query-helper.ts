/**
 * <p>Query helper functions used when doing alot of repetive calling in the api.
 * Alot of queries follow the same strucutre - either you query over a set or search for a specific(id). When you
 * query over a set you usually want to have functions to manipulate the set
 * before you get the data back.</p>
 *
 * We have specified these to:
 * <ul>
 * <li><b>sort</b> - Sorting the incoming data</li>
 * <li><b>result</b> - What attributes should be shown</li>
 * <li><b>find</b> - Find depeding on logic operators as less then and so on</li>
 * </ul>
 * How to use these query see the api documents for more information
 *
 * @module helper/query-helper
 */

/**
 * Express Request
 * @external Request
 * @see {@link http://expressjs.com/api.html#req}
 */

/**
 * Express Response
 * @external Response
 * @see {@link http://expressjs.com/api.html#res}
 */

/**
 * Mongoose schema
 * @external Schema
 * @see {@link http://mongoosejs.com/docs/guide.html}
 */

/**
 * @callback checkVariablesOkCb
 * @param {Boolean} alrighty If the values were correct
 */

/**
 * @callback parseValuesCb
 * @param {Error} err If there is an error while parsing
 * @param {Object[]} values Will return a list of parsed values (see QueryType for what types it'll parse)
 */

import async = require('async');
import type { Request, Response } from 'express';
import mongoose = require('mongoose');

const { ObjectId } = mongoose.Types;
import validator = require('validator');
import { mainLogger as logger } from '../config/logger';

/** Description of the function
 @class
 @alias module:helper/query-helper.QueryType
 */
const QueryType = { JSON: 'json', STRING: 'str' };
const apiMsg = { illegalParams: 'Illegal parameter: ', missingParams: 'Missing parameter: ', errorValidate: 'Invalid parameter: ', formatFault: 'Invalid id', api: { hacking: 'Invalid field selection' } };
type Params = Record<string, [boolean, boolean, (value: unknown) => boolean]>;
type ValuesCallback = (error?: Error | null, values?: unknown[] | null) => void;
/** Json enum value */
QueryType.JSON = 'json';
/** String enum value */
QueryType.STRING = 'str';

/**
 * Functions for checking if the variables entered are corrrect. It is basically a
 * method for doing regex check on an array.
 *
 * @alias module:helper/query-helper.checkVariablesOk
 *
 *
 * @param {Object[][]} variables The variables in pairs [[String,regex]]
 * @param {checkVariablesOkCb} cb The callback function
 */
const checkVariablesOk = function (variables: ([string | undefined, RegExp] | [])[], cb: (valid: boolean) => void) {
  for (const i in variables) {
    const variable = variables[i][0];
    const regex = variables[i][1];

    if (variable === undefined) {
      cb(true);
      return;
    }

    if (variable.match(regex!) != null) {
      cb(false);
      return;
    }
  }
  cb(true);
};

const checkParams = function (req: Request, okParams: Params, cb: (error?: string) => void) {
  for (var attr in req.query) {
    // check to see the attribute is included as legal
    if (okParams[attr] !== undefined) {
      const isOkParam = okParams[attr][0];

      if (!isOkParam) {
        return cb(apiMsg.illegalParams + attr);
      }
    }

    // if the req.query contains unkowns params
    else {
      // return cb("Unkown param:" + attr);
    }
  }

  // iterate over params to check if there is a missing required param
  for (var attr in okParams) {
    const isRequired = okParams[attr][1];
    if (isRequired && req.query[attr] === undefined) {
      return cb(apiMsg.missingParams + attr);
    }
  }

  return cb();
};

const checkForValidInput = function (req: Request, okParams: Params, cb: (error?: string) => void) {
  for (const attr in req.query) {
    if (okParams[attr] !== undefined) {
      const validator = okParams[attr][2];
      const attrVal = req.query[attr];

      // loop through if attrVal is array
      if (Array.isArray(attrVal)) {
        for (const i in attrVal) {
          if (!validator(attrVal[i])) {
            return cb(`${apiMsg.errorValidate + attr} with value=${attrVal}`);
          }
        }
      }

      // otherwise check single input
      else if (!validator(attrVal)) {
        return cb(`${apiMsg.errorValidate + attr} with value=${attrVal}`);
      }
    }
  }

  return cb();
};

/**
 * Prototype function helping with the parsing of values of different types.
 *
 * @alias module:helper/query-helper.parseValues
 *
 *
 * @param {Object[][]} values The values in pairs [[data,QueryType]];
 * @param {parseValuesCb} cb The callback function
 */
const parseValues = function (values: [unknown, string][], cb: ValuesCallback) {
  const returnValues = [];
  for (let i = 0; i < values.length; i++) {
    const valPair = values[i];
    const data = valPair[0];
    const type = valPair[1];

    switch (type) {
      case QueryType.STRING:
        returnValues.push(data === undefined ? '' : data);
        break;
      case QueryType.JSON:
        try {
          const jsonData = data === undefined ? {} : JSON.parse(String(data));
          returnValues.push(jsonData);
        } catch (SyntaxError) {
          return cb(SyntaxError as Error, null);
        }
        break;
    }
  }
  return cb(null, returnValues);
};

/**
 * Prototype function for doing a rest query on result,find and sort data
 *
 * @alias module:helper/query-helper.restQuery
 *
 *
 * @param {external:Request} req The request
 * @param {String} result The result variable
 * @param {Json} find The find variable
 * @param {String} sort The sort variable
 * @param {parseValuesCb} cb The callback function
 */
const restQuery = function <T>(result: string | undefined, find: unknown, sort: unknown, schema: mongoose.Model<T>, populate: string | null | undefined, cb: (error: mongoose.CallbackError, data?: unknown) => void) {
  let query;

  if (find === undefined) {
    query = schema.find({});
  } else {
    query = schema.find(find as mongoose.FilterQuery<T>);
  }
  if (result !== undefined) {
    query.select(result);
  }
  if (sort !== undefined) {
    query.sort(sort as Parameters<typeof query.sort>[0]);
  }
  if (populate !== undefined && populate) {
    query.populate(populate);
  }
  query.exec(function (err, data) {
    cb(err, data);
  });
};

/**
 * Prototype function for parsing the request body with specific find, result and sort values
 *
 * @alias module:helper/query-helper.parseFindResultSort
 *
 *
 * @param {external:Request} req The request
 * @param {parseValuesCb} cb The callback function
 */
const parseFindResultSort = function (req: Request, cb: ValuesCallback) {
  const { find } = req.query;
  const { result } = req.query;
  const { sort } = req.query;
  parseValues(
    [
      [find, QueryType.JSON],
      [result, QueryType.STRING],
      [sort, QueryType.STRING],
    ],
    function (err, values) {
      return cb(err, values);
    }
  );
};

/** This function is used if you want to add special data to the find parameter.
 * @name FindFunction
 * @function
 * @param {Json} find The find query you want to manipulate
 *
 * @example
 * // Find is current searching for user with admin privileges. We want to search for admin but with username Derp.
 * // find = {"admin" : true}
 * FindFunction(find) {find['username'] = "derp"};
 * // find = {"admin" : true,"username" : "derp"}
 *
 *
 *
 */

/**
 * Prototype function for making specific find,result and sort query at the same time.
 * This should be used when you want to make a query over a set and
 * make use of filter, find and sort functions.
 *
 * @alias module:helper/query-helper.doFindResultSortQuery
 *
 *
 * @param {external:Request} req The request
 * @param {external:Response} The response
 * @param {String} result_regex What result should not be included (like password and so on)
 * @param {external:Schema} schema The schema you want the query to be placed on
 * @param {FindFunction} [find_function] If you want to add something to the find function
 */
const doFindResultSortQuery = function <T> (
  req: Request,
  res: Response,
  result_regex: RegExp | null,
  populate: string | null,
  schema: mongoose.Model<T>,
  find_function?: (find: unknown) => void,
  res_function?: (result: string) => void
) {
  let parsedValues: unknown[];

  function parseValues(cb: async.ErrorCallback) {
    parseFindResultSort(req, function (err, values) {
      if (err) {
        logger.error(err);
        res.status(400).send({ err: `${err}` });
        cb(err);
      } else {
        parsedValues = values!;
        cb(null);
      }
    });
  }

  function execQuery(cb: async.ErrorCallback<Error | string>) {
    const find = parsedValues[0];
    if (find_function !== undefined) {
      find_function(find);
    }

    const result = parsedValues[1] as string;
    if (res_function !== undefined) {
      res_function(result);
    }

    const sort = parsedValues[2];
    checkVariablesOk(
      [result_regex == null ? [] : [result, result_regex]],
      function (alrighty) {
        // do the rest query
        if (alrighty) {
          restQuery(result, find, sort, schema, populate, function (err, data) {
            if (err) {
              logger.error(err);
              res.status(400).send({ err });
            } else {
              res.send(data);
            }
            cb(null);
          });
        } else {
          res.status(400).send({ err: apiMsg.api.hacking });
          cb(apiMsg.api.hacking);
        }
      }
    );
  }

  async.series<unknown, Error | string>([parseValues, execQuery]);
};

/**
 * Prototype function for making specific id query. This does it all and is therefor and
 * you really dont need to do shiiiiiit. This should be used when you want to make a query
 * over just one item - "FindOne".
 *
 * @alias module:helper/query-helper.doIdQuery
 *
 * @param {external:Request} req The request
 * @param {external:Response} res The response
 * @param {String} id The id the query will be based on
 * @param {String} select_format If you want to exclude or include certain attributes
 * @param {external:Schema} schema The schema you want the query to be placed on
 * @param {String/Json} [populate] If you want to populate from other schema (same as join in SQL)
 */
const doIdQuery = function <T>(req: Request, res: Response, id: string, select_format: string | null | undefined, schema: mongoose.Model<T>, populate?: string) {
  if (mongoose.Types.ObjectId.isValid(id)) {
    let query;
    query = schema.findOne({ _id: new ObjectId(id) });

    if (populate !== undefined && populate) {
      query.populate(populate);
    }

    query.exec(function (err, data) {
      if (err) {
        logger.error(err);
        res.status(400).send({ err });
      } else {
        res.send(data);
      }
    });
  } else {
    res.status(400).send({ err: apiMsg.formatFault });
  }
};

export { checkForValidInput, checkParams, doIdQuery, restQuery, QueryType, parseValues, checkVariablesOk, parseFindResultSort, doFindResultSortQuery };
