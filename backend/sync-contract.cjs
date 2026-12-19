const fs=require('node:fs'),v=require('../dist/vision');
fs.writeFileSync(__dirname+'/vision-contract.mjs','export const PROMPT='+JSON.stringify(v.PROMPT)+';\nexport const schema='+JSON.stringify(v.schema)+';\nexport const MODELS='+JSON.stringify(v.MODELS)+';\n');

const s=require('../dist/match-search');
fs.writeFileSync(__dirname+'/search-contract.mjs','export const MODEL='+JSON.stringify(s.MODEL)+';\n'+['clean','validDate','decode','payload'].map(k=>'export const '+k+'='+s[k].toString()+';').join('\n')+'\n');
