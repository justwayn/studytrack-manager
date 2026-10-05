import {mkdirSync,cpSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const php=process.env.PHP_BIN||(existsSync('C:/xampp/php/php.exe')?'C:/xampp/php/php.exe':'php');
mkdirSync('dist',{recursive:true});
cpSync('public/assets','dist/assets',{recursive:true});
for(const route of ['/','/dashboard','/planner']){
 const output=route==='/'?'dist':'dist'+route;
 mkdirSync(output,{recursive:true});
 const file=path.resolve('public/index.php').replaceAll('\\','/');
 const result=spawnSync(php,['-r',`$exportRoute = '${route}'; include '${file}';`],{encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr);
 if(!result.stdout.includes('data-runtime="static"'))throw Error('Export failed: '+route);
 writeFileSync(output+'/index.html',result.stdout);
}
if(existsSync('.openai/hosting.json')){
 const manifest=JSON.parse(readFileSync('.openai/hosting.json','utf8'));
 manifest.static={directory:'dist'};
 writeFileSync('.openai/hosting.json',JSON.stringify(manifest,null,2)+'\n');
}
console.log('Exported landing page, dashboard, and study planner. Hosted demo uses browser-local storage.');
