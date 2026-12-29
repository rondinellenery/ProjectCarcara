import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {parse} from './samples.mjs'
for(const mode of ['Dados-Teste','Dados-Principal']){
try{
const data=parse(readFileSync(join(process.env.LOCALAPPDATA,'CarcarasDoSertao70',mode,'Lua','carcara-observado.txt'),'utf8'))
console.log(mode,'amostras:',data.length)
console.log('Campos:',[...new Set(data.flatMap(p=>Object.keys(p)))].join(', '))
}catch{console.log(mode,'sem arquivo de leitura')}
}
