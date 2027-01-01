// Converte apenas a geometria do mundo em quatro camadas de cor.
// Não envia XML, SVG, nomes de jogadores ou posições individuais.
import {createReadStream} from "node:fs";
import {deflateSync} from "node:zlib";
const attr = (tag, k) => new RegExp("\\b" + k + "\\s*=\\s*[\"']([^\"']+)[\"']", "i").exec(tag)?.[1];
async function* cells(file) {
  let buf = "";
  for await (const chunk of createReadStream(file, { encoding: "utf8" })) {
    buf += chunk;
    let end;
    while ((end = buf.indexOf("</cell>")) !== -1) {
      const row = buf.slice(0, end);
      buf = buf.slice(end + 7);
      const start = row.lastIndexOf("<cell ");
      if (start >= 0) yield row.slice(start);
    }
    if (buf.length > 16000000) throw Error("Célula não reconhecida");
  }
}
export async function renderWorld(file) {
  const shapes = [[], [], [], []],
    edges = { 256: 0, 300: 0 };
  let high = 0,
    points = 0;
  for await (const row of cells(file)) {
    const tag = row.slice(0, row.indexOf(">")),
      x = Number(attr(tag, "x")),
      y = Number(attr(tag, "y"));
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > 500 || y > 500)
      continue;
    for (const [f] of row.matchAll(/<feature\b[^>]*>[\s\S]*?<\/feature>/g)) {
      const type = /water|river|lake/i.test(f)
        ? 1
        : /highway|road|street/i.test(f)
          ? 2
          : /building/i.test(f)
            ? 3
            : /forest|wood/i.test(f)
              ? 0
              : null;
      if (type === null) continue;
      const pairs = [];
      for (const [pt] of f.matchAll(/<point\b[^>]*>/g)) {
        const a = Number(attr(pt, "x")),
          b = Number(attr(pt, "y"));
        if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a > 300 || b > 300)
          continue;
        for (const v of [a, b]) {
          if (v === 256 || v === 300) edges[v]++;
          high = Math.max(high, v);
        }
        pairs.push([a, b]);
        points++;
        if (points > 5000000) throw Error("Mapa grande demais");
      }
      if (pairs.length >= 2) shapes[type].push([x, y, pairs]);
    }
  }
  const size = edges[300] > 0 ? 300 : edges[256] > 0 && high <= 256 ? 256 : 0;
  if (!size || !points) throw Error("Escala não reconhecida");
  let xmin=Infinity,ymin=Infinity,xmax=0,ymax=0;
  for(const layer of shapes)for(const [x,y] of layer){
    xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
    ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
  }
  const bounds=[(xmin-1)*size,(ymin-1)*size,(xmax-xmin+3)*size,(ymax-ymin+3)*size];
  for(const side of [4096,3072,2048,1536,1024,768]){
    const grid=Buffer.alloc(side*side);
    const set=(x,y,c)=>{if(x>=0&&x<side&&y>=0&&y<side)grid[y*side+x]=c};
    for(const [i,layer] of shapes.entries())for(const [x,y,pairs] of layer){
      const polygon=pairs.map(([a,b])=>[(x*size+a-bounds[0])*side/bounds[2],(y*size+b-bounds[1])*side/bounds[3]]);
      const cuts=new Map();
      for(let k=0;k<polygon.length;k++){
        const [a,b]=polygon[k],[c,d]=polygon[(k+1)%polygon.length];
        if(i===2||polygon.length===2){
          if(k===polygon.length-1)break;
          const n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)));
          for(let j=0;j<=n;j++)set(Math.floor(a+(c-a)*j/n),Math.floor(b+(d-b)*j/n),i+1);
        }else{
          for(let r=Math.ceil(Math.min(b,d)-0.5);r+0.5<Math.max(b,d);r++){
            if(!cuts.has(r))cuts.set(r,[]);
            cuts.get(r).push(a+(r+0.5-b)*(c-a)/(d-b));
          }
        }
      }
      if(i===3)set(Math.floor(polygon[0][0]),Math.floor(polygon[0][1]),4);
      for(const [row,values] of cuts){
        values.sort((a,b)=>a-b);
        for(let j=1;j<values.length;j+=2){
          const start=Math.ceil(values[j-1]-0.5),end=Math.ceil(values[j]-0.5);
          if(start<end)grid.fill(i+1,row*side+start,row*side+end);
        }
      }
    }
    const pixels=deflateSync(grid).toString("base64");
    if(pixels.length<4000000)return {bounds,side,pixels};
  }
  throw Error("Mapa acima do limite.");
}
