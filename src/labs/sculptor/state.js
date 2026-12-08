import {preset,validateShape,sculpt} from './model.js';
export function workspace(initial=preset('flat')) {
  let shape=validateShape(initial),start=null,origin=null,brush=null,target=-1;
  const past=[],future=[];
  function record(old){past.push(old);if(past.length>50)past.shift();future.length=0;}
  function end(){if(start&&shape.points!==start.points)record(start);start=null;}
  return {get shape(){return shape;},get active(){return !!start;},
    get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},
    setBrush(b){end();shape={...shape,brush:{...b}};},
    begin(q,index=-1){end();start=shape;target=index;const p=shape.points[index];origin=p?[p.u,p.v]:q.slice();brush=shape.brush;},
    move(amount){if(!start)return;shape=sculpt(start,origin,amount,brush,target);},
    end,replace(next){const checked=validateShape(next);end();record(shape);shape=checked;},
    undo(){end();if(past.length){future.push(shape);shape=past.pop();}},
    redo(){end();if(future.length){past.push(shape);shape=future.pop();}}
  };
}
const key='manifold.sculptor.library.v1';
export function library(storage){
  const backend=()=>storage??globalThis.localStorage;
  function read(){const list=JSON.parse(backend().getItem(key)||'[]');if(!Array.isArray(list))throw Error('Invalid library');return list;}
  const write=rows=>backend().setItem(key,JSON.stringify(rows));
  const title=s=>{if(typeof s!=='string'||!s.trim()||s.trim().length>80)throw RangeError('请输入 1–80 字名称 / Name must have 1–80 characters');return s.trim();};
  function save(name,shape){const rows=read(),id=crypto.randomUUID();rows.push({id,name:title(name),shape:validateShape(shape)});write(rows);return id;}
  function entry(id){const found=read().find(row=>row.id===id);if(!found)throw RangeError('请选择作品 / Select a saved shape');return found;}
  return {list:()=>read().map(({id,name})=>({id,name})),save,load:id=>validateShape(entry(id).shape),
    rename(id,name){entry(id);write(read().map(r=>r.id===id?{...r,name:title(name)}:r));},
    duplicate(id){const r=entry(id);return save(r.name.slice(0,72)+' · copy',r.shape);},
    delete(id){entry(id);write(read().filter(r=>r.id!==id));}};
}
