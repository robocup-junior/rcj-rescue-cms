import {test} from 'node:test';
import assert = require('node:assert/strict');
import fs = require('node:fs');
import path = require('node:path');
import vm = require('node:vm');
import type {MazeMapBuilder,ViewMazeCell} from '../shared/mapViewTypes';

interface ViewHelpers {buildMazeMap:MazeMapBuilder;mazeVictimImage(cell:ViewMazeCell|null|undefined,side:string):string|null}
function helpers():ViewHelpers {
  const context={document:{querySelectorAll(){return [];},querySelector(){return null;}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/javascripts/line_view.js'),'utf8'),context);
  return context as typeof context & ViewHelpers;
}

test('Maze view geometry preserves tile proportions and positions for all four rotations',()=>{
  const view=helpers();
  const cells:Record<string,ViewMazeCell>={
    '1,1,0':{isLinear:false,tile:{reachable:true,victims:{floor:'Red'}}},
    '0,1,0':{isWall:true,ignoreWall:true},
  };
  const positions:[number,string,string,string,string][]=[
    [0,'0%','0%','50%','100%'],[90,'0%','0%','100%','50%'],
    [180,'50%','0%','50%','100%'],[270,'0%','50%','100%','50%'],
  ];
  for(const [rotation,left,top,width,height] of positions){
    const map=view.buildMazeMap(cells,2,1,0,rotation);
    assert.equal(map.tiles.length,2);
    assert.equal(map.tiles[0].style.left,left);
    assert.equal(map.tiles[0].style.top,top);
    assert.equal(map.tiles[0].style.width,width);
    assert.equal(map.tiles[0].style.height,height);
    assert.equal(map.tiles[0].victims,true);
    assert.equal(map.tiles[0].cls['is-floating'],true);
    assert.equal(map.tiles[1].cls['is-void'],true);
    assert.equal(map.walls[0].kind,'ignored');
  }
});

test('Maze view images distinguish floor victims from cognitive targets and empty cells',()=>{
  const view=helpers();
  assert.equal(view.mazeVictimImage({tile:{victims:{floor:'Red'}}},'floor'),'/images/red_floor.png');
  for(const cell of [null,undefined,{}, {tile:{victims:{left:'None'}}}, {tile:{victims:{left:'Cognitive'}}}]){
    assert.equal(view.mazeVictimImage(cell,'left'),null);
  }
});
