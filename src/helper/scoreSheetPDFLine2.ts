import fs = require('fs');
import path = require('path');
import type { LinePrintRun, LineRenderMap, LineRenderTile } from './renderTypes';
import type { Response } from 'express';
const rules: Record<string, { generateScoreSheet(res: Response, runs: LinePrintRun[]): Promise<void> }> = {};
const scoreSheetPath = path.join(__dirname, 'scoreSheetPDFLineRules');

let supportedRules: string[] = [];
fs
  .readdirSync(scoreSheetPath)
  .forEach((file) => {
    const name = file.replace(/\.js$/, '');
    rules[name] = require(`./scoreSheetPDFLineRules/${file}`);
    supportedRules.push(name);
  });

import lineSSR = require('./lineSSR');

async function ensureMapImages(runs: LinePrintRun[]) {
  const tmpDir = path.join(__dirname, '../tmp/course');
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  // The picture of each map, made once for all the runs on it
  const images = new Map();
  for (const run of runs) {
    if (run.map) {
      // Kept as a file by the id of the map: only one of the database's (the maps the public editors
      // send have one of their own, which could be ../...)
      const id = run.map._id ? String(run.map._id) : null;
      const file = id && /^[0-9a-f]{24}$/i.test(id) ? path.join(tmpDir, `${id}.png`) : null;
      const mapKey = id || `inline-${runs.indexOf(run)}`;
      if (!images.has(mapKey)) {
        let rule = '2026';
        if (run.competition && run.competition.leagues && run.team) {
          const league = run.competition.leagues.find((l) => l.league == run.team.league);
          if (league) rule = league.rule!;
        }

        run.mapImageBuffer = await lineSSR.generatePNG(run.map, rule);
        images.set(mapKey, run.mapImageBuffer);
        if (file) fs.writeFileSync(file, run.mapImageBuffer);
      } else {
        run.mapImageBuffer = images.get(mapKey);
      }
    }
  }
}

export const generateScoreSheet = async function (res: Response, runs: LinePrintRun[]) {
  await ensureMapImages(runs);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="scoresheet.pdf"');
  if (runs.length > 0) {
    let run = runs[0];
    const league = run.competition.leagues.find((l) => l.league == run.team.league);
    return rules[league!.rule!].generateScoreSheet(res, runs)
  }
  return rules[supportedRules[0]].generateScoreSheet(res, runs)
};

export const generateScoreSheetsFromMaps = async function (res: Response, maps: LineRenderMap[], rule: string, noQR = false) {
  const dummyRuns = maps.map(map => {
    // Normalize tiles if they are in object format from the frontend
    let normalizedTiles = map.tiles as LineRenderTile[];
    if (map.tiles && !Array.isArray(map.tiles)) {
      normalizedTiles = Object.entries(map.tiles).map(([key, tile]) => {
        const [x, y, z] = key.split(',').map(Number);
        return { ...tile, x, y, z };
      });
    }

    return {
      _id: map._id || '000000000000000000000000',
      competition: {
        name: (map.competition && map.competition.name) || 'Competition',
        logo: (map.competition && map.competition.logo) || '',
        leagues: [{
          league: map.league || 'Line',
          rule: rule
        }]
      },
      team: {
        name: '',
        teamCode: '',
        league: map.league || 'Line',
      },
      startTime: null,
      round: { name: '' },
      field: { name: '' },
      map: {
        ...map,
        tiles: normalizedTiles
      },
      noQR: noQR || map.noQR,
    };
  });

  return await generateScoreSheet(res, dummyRuns);
};

export const generateScoreSheetFromMap = async function (res: Response, map: LineRenderMap, rule: string) {
  return await generateScoreSheetsFromMaps(res, [map], rule, map.noQR);
};
