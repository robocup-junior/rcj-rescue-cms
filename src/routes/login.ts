/**
 * Created by rasmuse on 2015-02-26.
 */

//= =======================================================================
//                          Libraries
//= =======================================================================

import passport = require('passport');
import express = require('express');

const router = express.Router();

//= =======================================================================
//                          /login
//= =======================================================================

router.get('/', function (req, res) {
  res.render('login');
});

export = router;
