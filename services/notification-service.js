'use strict';
const crypto = require('node:crypto');
const nodemailer = require('nodemailer');
const CONFIG = require('../config');
let transporter;
function mailer(){
  if(!transporter){const password=process.env.SMTP_PASSWORD;if(!password||!CONFIG.smtp?.host||!CONFIG.smtp?.user)throw new Error('SMTP is not configured');transporter=nodemailer.createTransport({host:CONFIG.smtp.host,port:Number(CONFIG.smtp.port||587),secure:!!CONFIG.smtp.secure,requireTLS:!CONFIG.smtp.secure,auth:{user:CONFIG.smtp.user,pass:password}});}
  return transporter;
}
async function sendEmail({to,cc,bcc,subject,text,html,attachments=[]}){if(!to||!String(to).includes('@'))throw new Error('Valid recipient email is required');const options={from:CONFIG.smtp.from||CONFIG.smtp.user,to,subject,text,html,attachments};if(cc&&((Array.isArray(cc)&&cc.length)||(!Array.isArray(cc)&&String(cc).trim())))options.cc=cc;if(bcc&&((Array.isArray(bcc)&&bcc.length)||(!Array.isArray(bcc)&&String(bcc).trim())))options.bcc=bcc;return mailer().sendMail(options);}
async function queue(conn,{userId,userType,eventKey,subject,message,applicationId=null,queryId=null,channels}){
  const [prefs]=await conn.execute('SELECT email_enabled,in_app_enabled FROM notification_preferences WHERE user_id=? AND user_type=? LIMIT 1',[userId,userType]);
  const p=prefs[0]||{email_enabled:1,in_app_enabled:1};
  const table=userType==='customer'?'customers':'employees';const [users]=await conn.execute(`SELECT email,full_name FROM ${table} WHERE id=? AND is_active=1 LIMIT 1`,[userId]);const u=users[0];if(!u)return;
  const selected=(channels||['email']).filter(channel=>channel==='email');
  if(selected.includes('email')&&p.email_enabled&&u.email){
    await conn.execute("INSERT INTO notification_outbox(user_id,user_type,event_key,channel,recipient,subject,message,application_id,query_id,status,next_attempt_at) VALUES(?,?,?,'email',?,?,?,?,?,'queued',NOW())",[userId,userType,eventKey,u.email,subject||'Sobhakrita notification',message,applicationId,queryId]);
  }
}
async function processOutbox(pool,limit=20){
  const conn=await pool.getConnection();let rows=[];
  try{await conn.beginTransaction();await conn.execute("UPDATE notification_outbox SET status='queued',next_attempt_at=NOW() WHERE status='processing' AND updated_at<DATE_SUB(NOW(),INTERVAL 10 MINUTE)");const [found]=await conn.query("SELECT * FROM notification_outbox WHERE status='queued' AND channel='email' AND next_attempt_at<=NOW() ORDER BY id LIMIT ? FOR UPDATE SKIP LOCKED",[limit]);rows=found;for(const r of rows)await conn.execute("UPDATE notification_outbox SET status='processing',updated_at=NOW() WHERE id=?",[r.id]);await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
  for(const r of rows){try{const result=await sendEmail({to:r.recipient,subject:r.subject,text:r.message});await pool.execute("UPDATE notification_outbox SET status='sent',sent_at=NOW(),updated_at=NOW(),last_error=NULL WHERE id=?",[r.id]);await pool.execute('INSERT INTO notification_delivery_events(outbox_id,event_type,provider_message_id,payload) VALUES(?,?,?,?)',[r.id,'provider_accepted',result?.messageId||null,JSON.stringify({provider:'smtp'})]);}catch(e){await pool.execute('INSERT INTO notification_delivery_events(outbox_id,event_type,payload) VALUES(?,?,?)',[r.id,'provider_error',JSON.stringify({error:String(e.message||e).slice(0,500)})]).catch(()=>{});const attempts=Number(r.attempts||0)+1,terminal=attempts>=5;const delay=[1,5,15,60][Math.min(attempts-1,3)];await pool.execute("UPDATE notification_outbox SET status=?,attempts=?,next_attempt_at=DATE_ADD(NOW(),INTERVAL ? MINUTE),last_error=?,updated_at=NOW() WHERE id=?",[terminal?'failed':'queued',attempts,delay,String(e.message||e).slice(0,1000),r.id]);}}
  return rows.length;
}
module.exports={sendEmail,queue,processOutbox};
