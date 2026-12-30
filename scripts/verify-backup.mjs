import {DatabaseSync} from 'node:sqlite';
import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
const path=process.argv[2];if(!path)throw Error('Informe o caminho de um export SQL confiável do D1');
if(statSync(path).size>256*1024*1024)throw Error('Export grande demais para este ensaio local');
const db=new DatabaseSync(':memory:',{allowExtension:false});
// Only accept a trusted D1 export from this project. Do not run untrusted SQL.
const sql=readFileSync(path,'utf8');
if(/\b(?:ATTACH|DETACH|load_extension|VACUUM\s+INTO)\b/i.test(sql))throw Error('Comando externo não permitido no ensaio');
db.exec(sql);
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
for(const table of ['settings','communities','providers','listings','price_observations','publication_jobs','devices','commission_events','expenses','audit_log']){
 const count=db.prepare('SELECT COUNT(*) n FROM '+table).get().n;console.log(table+': '+count);
}
assert.equal(db.prepare('SELECT COUNT(*) n FROM settings WHERE id=1').get().n,1);
db.close();console.log('Restauração em memória e integridade OK. Nenhum banco remoto alterado.');
