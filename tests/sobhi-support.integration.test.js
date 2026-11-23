'use strict';
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
process.env.DB_HOST='mock'; process.env.DB_NAME='mock'; process.env.DB_USER='mock'; process.env.DB_PASSWORD='mock'; process.env.GEMINI_API_KEY='';
const mysql=require('mysql2/promise');
const history=[]; let insertedQuery=null; let insertedMessage=null; let queryId=0;
mysql.createPool=()=>({
  async execute(sql,params=[]){
    if(sql.includes('SELECT user_id,user_type FROM auth_sessions')) return [[{user_id:42,user_type:'customer'}]];
    if(sql.includes('UPDATE auth_sessions SET expires_at')) return [{affectedRows:1}];
    if(sql.includes('FROM customers WHERE id=? AND is_active=1')) return [[{id:42,full_name:'Test Customer',email:'test@example.invalid',phone:'9000000000',role:'customer',is_active:1,must_change_password:0}]];
    if(sql.includes("FROM chat_sessions WHERE id=? AND customer_id=? AND status='Open'")) return [[{id:7}]];
    if(sql.includes('SELECT sender_type,message_text FROM chat_messages')) return [[...history].reverse()];
    if(sql.includes('SELECT id FROM applications WHERE reference_number=? AND customer_id=?')) return [[]];
    if(sql.includes('INSERT INTO queries(customer_id,application_id,subject,category)')) { insertedQuery=params; queryId=91; return [{insertId:queryId}]; }
    if(sql.includes('UPDATE queries SET reference_number=?')) return [{affectedRows:1}];
    if(sql.includes('INSERT INTO query_messages(query_id,sender_user_id,sender_type,message_text)')) { insertedMessage=params; return [{insertId:1}]; }
    if(sql.includes('INSERT INTO audit_logs')) return [{insertId:1}];
    if(sql.includes('INSERT INTO notifications')) return [{insertId:1}];
    if(sql.includes('INSERT INTO chat_messages')) {
      if(sql.includes('sender_user_id,sender_type,message_text')) history.push({sender_type:params[2],message_text:params[3]});
      else history.push({sender_type:'sobhi',message_text:params[1]});
      return [{insertId:history.length}];
    }
    throw new Error('Unexpected SQL: '+sql);
  }, async query(){return [[{ok:1}]];}
});
const api=require('../node-api');
async function send(message){
  const req=Readable.from([Buffer.from(JSON.stringify({action:'chat-message',sessionId:7,message}))]);
  req.method='POST'; req.headers={cookie:'sfs.sid='+'a'.repeat(64),'content-type':'application/json'}; req.socket={remoteAddress:'127.0.0.1'};
  const res={headersSent:false,writeHead(status,headers){this.statusCode=status;this.headers=headers;this.headersSent=true;},end(value){this.body=value;}};
  await api.handle(req,res,new URL('http://localhost/api/portal'));
  assert.equal(res.statusCode,201); return JSON.parse(res.body);
}
(async()=>{
  // Recreate the customer's existing chat where Sobhi offered support after an unsupported question.
  history.push({sender_type:'customer',message_text:'My application question could not be answered.'});
  history.push({sender_type:'sobhi',message_text:'I could not find a reliable answer in our current information. I can ask our support team to help you with this.'});
  const result=await send('yes');
  assert.match(result.answer,/SFSQ2026\d{6}/,'yes after the support offer must return a support reference');
  assert.ok(insertedQuery,'support query must be inserted');
  assert.equal(insertedQuery[0],42,'ticket must belong to authenticated customer');
  assert.match(insertedMessage[3],/application question could not be answered/i,'ticket should contain the customer issue context');
  assert.match(history.at(-1).message_text,/SFSQ2026\d{6}/,'Sobhi must return the generated support reference');
  console.log('Sobhi support handoff integration tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
