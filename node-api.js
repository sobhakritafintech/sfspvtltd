'use strict';
// Node.js-only replacement for the former PHP APIs. Uses the existing GoDaddy DB_* env vars.
const mysql = require('mysql2/promise');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const { answerCustomerMessage } = require('./sobhi-customer');
const logger = require('./logger');
const CONFIG = require('./config');
// Read ignored local .env for CLI scripts too; host-provided environment values take precedence.
(function loadLocalEnv(){const envPath=path.join(__dirname,'.env');if(!fs.existsSync(envPath))return;for(const raw of fs.readFileSync(envPath,'utf8').split(/\r?\n/)){const line=raw.trim();if(!line||line.startsWith('#'))continue;const m=line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);if(!m||Object.prototype.hasOwnProperty.call(process.env,m[1]))continue;let v=m[2].trim();if((v.startsWith('\"')&&v.endsWith('\"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);process.env[m[1]]=v;}})();
const loginAttempts = new Map();
let pool;
function db(){
  if(pool) return pool;
  for(const k of ['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD']) if(!String(process.env[k]||'').trim()) { const e=new Error('Database is not configured.');e.code='DATABASE_NOT_CONFIGURED';throw e; }
  pool=mysql.createPool({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD,waitForConnections:true,connectionLimit:5,charset:'utf8mb4',timezone:'+00:00',decimalNumbers:true}); return pool;
}
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'});res.end(JSON.stringify(obj));}
function cookieMap(req){return Object.fromEntries(String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),decodeURIComponent(x.slice(i+1))]}));}
function setCookie(res,req,id){const secure=(req.headers['x-forwarded-proto']==='https')||process.env.NODE_ENV==='production';res.setHeader('Set-Cookie',`sfs.sid=${encodeURIComponent(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800${secure?'; Secure':''}`);}
async function getSession(req,res){const id=cookieMap(req)['sfs.sid'];if(!id||!/^[a-f0-9]{64}$/i.test(id))return null;const tokenHash=crypto.createHash('sha256').update(id).digest('hex');const [rows]=await db().execute('SELECT user_id,user_type FROM auth_sessions WHERE token_hash=? AND expires_at>NOW() LIMIT 1',[tokenHash]);if(!rows[0])return null;await db().execute('UPDATE auth_sessions SET expires_at=DATE_ADD(NOW(),INTERVAL 8 HOUR),last_seen_at=NOW() WHERE token_hash=?',[tokenHash]);return {id,user:rows[0].user_id?{id:rows[0].user_id,role:rows[0].user_type}:null};}
async function createSession(req,res,user){const id=crypto.randomBytes(32).toString('hex');const tokenHash=crypto.createHash('sha256').update(id).digest('hex');await db().execute('INSERT INTO auth_sessions(token_hash,user_id,user_type,expires_at,last_seen_at) VALUES(?,?,?,?,NOW())',[tokenHash,user.id,user.role,new Date(Date.now()+8*60*60*1000)]);setCookie(res,req,id);return {id,user};}
async function destroySession(req,res){const id=cookieMap(req)['sfs.sid'];if(id&&/^[a-f0-9]{64}$/i.test(id)){const tokenHash=crypto.createHash('sha256').update(id).digest('hex');await db().execute('DELETE FROM auth_sessions WHERE token_hash=?',[tokenHash]);}res.setHeader('Set-Cookie','sfs.sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'+((req.headers['x-forwarded-proto']==='https'||process.env.NODE_ENV==='production')?'; Secure':''));}
async function body(req,limit=1024*1024){let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>limit)throw Object.assign(new Error('Request is too large.'),{status:413});chunks.push(c);}const raw=Buffer.concat(chunks).toString('utf8');if(!raw)return {};try{return JSON.parse(raw);}catch{throw Object.assign(new Error('Invalid JSON request.'),{status:400});}}
async function currentUser(req,res){const s=await getSession(req,res);if(!s||!s.user)return null;const {id,role}=s.user;let rows;if(role==='customer') [rows]=await db().execute("SELECT id,full_name,email,phone,'customer' role,is_active,0 must_change_password FROM customers WHERE id=? AND is_active=1",[id]);else [rows]=await db().execute('SELECT id,full_name,email,phone,role,is_active,must_change_password FROM employees WHERE id=? AND is_active=1',[id]);if(!rows[0]||rows[0].role!==role){s.user=null;return null;}return rows[0];}
function fail(status,error){const e=new Error(error);e.status=status;throw e;}
function applicationPiiKey(){const value=String(process.env.APPLICATION_PII_ENCRYPTION_KEY||'').trim();if(!/^[a-f0-9]{64}$/i.test(value))fail(503,'Secure application storage is not configured. Please contact the administrator.');return Buffer.from(value,'hex');}
function encryptApplicationPii(value){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',applicationPiiKey(),iv);const encrypted=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return JSON.stringify({v:1,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:encrypted.toString('base64')});}
function decryptApplicationPii(value){if(!value)return null;const record=typeof value==='string'?JSON.parse(value):value;if(!record||record.v!==1)return null;const decipher=crypto.createDecipheriv('aes-256-gcm',applicationPiiKey(),Buffer.from(record.iv,'base64'));decipher.setAuthTag(Buffer.from(record.tag,'base64'));return JSON.parse(Buffer.concat([decipher.update(Buffer.from(record.data,'base64')),decipher.final()]).toString('utf8'));}
function maskPii(value,visible=2){const s=String(value||'');return s.length>visible?'•'.repeat(Math.max(0,s.length-visible))+s.slice(-visible):'••••';}
function pdfEscape(value){return String(value??'').normalize('NFKD').replace(/[^\x20-\x7E]/g,' ').replace(/[\\()]/g,'\\$&');}
function pdfStreamObject(dictionary, data){return Buffer.concat([Buffer.from(`${dictionary}\nstream\n`,'binary'),data,Buffer.from('\nendstream','binary')]);}
function assemblePdf(objects){let chunks=[Buffer.from('%PDF-1.4\n','binary')],offsets=[0],length=chunks[0].length;objects.forEach((obj,i)=>{offsets.push(length);const head=Buffer.from(`${i+1} 0 obj\n`,'binary'),tail=Buffer.from('\nendobj\n','binary'),body=Buffer.isBuffer(obj)?obj:Buffer.from(obj,'binary');chunks.push(head,body,tail);length+=head.length+body.length+tail.length;});const xrefOffset=length;let xref=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(let i=1;i<offsets.length;i++)xref+=`${String(offsets[i]).padStart(10,'0')} 00000 n \n`;xref+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;chunks.push(Buffer.from(xref,'binary'));return Buffer.concat(chunks);}
function decodeRgbaPng(buffer){let pos=8,width=0,height=0,bitDepth=0,colorType=0,parts=[];while(pos<buffer.length){const len=buffer.readUInt32BE(pos);const type=buffer.toString('ascii',pos+4,pos+8);const data=buffer.subarray(pos+8,pos+8+len);if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);bitDepth=data[8];colorType=data[9];}else if(type==='IDAT')parts.push(data);else if(type==='IEND')break;pos+=12+len;}if(bitDepth!==8||colorType!==6)throw new Error('Watermark PNG must be 8-bit RGBA.');const raw=zlib.inflateSync(Buffer.concat(parts)),stride=width*4,out=Buffer.alloc(height*stride);let offset=0;for(let y=0;y<height;y++){const filter=raw[offset++],row=y*stride;for(let x=0;x<stride;x++){const value=raw[offset++],a=x>=4?out[row+x-4]:0,b=y?out[row-stride+x]:0,c=y&&x>=4?out[row-stride+x-4]:0;let predictor=0;if(filter===1)predictor=a;else if(filter===2)predictor=b;else if(filter===3)predictor=Math.floor((a+b)/2);else if(filter===4){const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);predictor=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}out[row+x]=(value+predictor)&255;}}const rgb=Buffer.alloc(width*height*3),alpha=Buffer.alloc(width*height);let minX=width,minY=height,maxX=-1,maxY=-1;for(let i=0,j=0;i<out.length;i+=4,j++){rgb[j*3]=out[i];rgb[j*3+1]=out[i+1];rgb[j*3+2]=out[i+2];alpha[j]=out[i+3];if(out[i+3]>0){const x=j%width,y=Math.floor(j/width);if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}if(maxX<minX||maxY<minY)throw new Error('Watermark PNG contains no visible pixels.');const cropWidth=maxX-minX+1,cropHeight=maxY-minY+1,cropRgb=Buffer.alloc(cropWidth*cropHeight*3),cropAlpha=Buffer.alloc(cropWidth*cropHeight);for(let y=0;y<cropHeight;y++)for(let x=0;x<cropWidth;x++){const src=(y+minY)*width+(x+minX),dst=y*cropWidth+x;rgb.copy(cropRgb,dst*3,src*3,src*3+3);cropAlpha[dst]=alpha[src];}return {width:cropWidth,height:cropHeight,rgb:zlib.deflateSync(cropRgb),alpha:zlib.deflateSync(cropAlpha)};}
function brandedPdfObjects(content){const logoPath=path.join(__dirname,'assets','img','SFS_Logo_Black.jpg'),watermarkPath=path.join(__dirname,'assets','img','logo-watermark.png');const jpg=fs.readFileSync(logoPath),jpgSize={width:2656,height:1751},png=decodeRgbaPng(fs.readFileSync(watermarkPath));const page=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 11 0 R >> /XObject << /Logo 7 0 R /Watermark 8 0 R >> /ExtGState << /GS1 10 0 R >> >> /Contents 6 0 R >>`;return [`<< /Type /Catalog /Pages 2 0 R >>`,`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,page,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`,pdfStreamObject(`<< /Length ${Buffer.byteLength(content)} >>`,Buffer.from(content,'binary')),pdfStreamObject(`<< /Type /XObject /Subtype /Image /Width ${jpgSize.width} /Height ${jpgSize.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`,jpg),pdfStreamObject(`<< /Type /XObject /Subtype /Image /Width ${png.width} /Height ${png.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask 9 0 R /Length ${png.rgb.length} >>`,png.rgb),pdfStreamObject(`<< /Type /XObject /Subtype /Image /Width ${png.width} /Height ${png.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${png.alpha.length} >>`,png.alpha),`<< /Type /ExtGState /ca 0.55 /CA 0.55 >>`,`<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >>`];}
function brandedPdfPrefix(){
 // Reuse the exact pre-faded email watermark PNG. decodeRgbaPng trims only its
 // fully transparent outer padding, so the actual logo—not empty canvas—fills
 // a generous central footprint. The 11% baked alpha is preserved unchanged.
 // The logo is centred on the physical A4 page and remains behind all content.
 const watermarkWidth=390,watermarkHeight=308.5;
 const watermarkX=(595-watermarkWidth)/2,watermarkY=(842-watermarkHeight)/2;
 return `1 1 1 rg 0 0 595 842 re f\nq ${watermarkWidth} 0 0 ${watermarkHeight} ${watermarkX} ${watermarkY} cm /Watermark Do Q\nq /GS1 gs 82 0 0 54 48 770 cm /Logo Do Q\n0.10 0.15 0.21 rg 142 790 402 1 re f\n`;
}
function makeHrLetterPdf({title,employee,fields=[],paragraphs=[],table=null,reference,layout='structured'}){
 const t=(x,y,size,value,bold=false)=>`BT /${bold?'F2':'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`;
 const line=(x1,y1,x2,y2)=>`0.78 0.82 0.85 RG 0.7 w ${x1} ${y1} m ${x2} ${y2} l S`;
 const wrap=(value,max=92)=>{const words=String(value??'').split(/\s+/);const lines=[];let current='';for(const word of words){const next=(current+' '+word).trim();if(next.length>max&&current){lines.push(current);current=word;}else current=next;}if(current)lines.push(current);return lines;};
 const stream=[brandedPdfPrefix(),t(166,814,15,'SOBHAKRITA FINTECH SOLUTIONS',true),t(166,798,8,'PEOPLE OPERATIONS  |  OFFICIAL HR DOCUMENT'),t(166,758,8,`Document reference: ${reference}    |    Issue date: ${new Date().toISOString().slice(0,10)}`),line(48,744,547,744),t(48,706,18,title,true)];
 let y=676;
 if(layout==='formal-letter'){
  stream.push(t(48,y,9,'TO WHOM IT MAY CONCERN',true));y-=30;
  for(const paragraph of paragraphs){for(const row of wrap(paragraph,96)){if(y<170)break;stream.push(t(48,y,9,row));y-=16;}y-=12;}
  if(y>210){y-=18;}
  stream.push(t(48,y,9,'Yours faithfully,'));y-=42;
  stream.push(t(48,y,10,'For Sobhakrita Fintech Solutions Pvt. Ltd.',true));y-=18;
  stream.push(line(48,y-12,210,y-12),t(48,y-30,8,'Authorised Signatory  |  Human Resources'));
 }else{
  stream.push(t(48,y,9,`This document is issued for ${employee.full_name||'the employee'} based on the employee records maintained by Human Resources.`));y-=30;
  for(const field of fields){if(y<190)break;const label=String(field[0]??'');const value=String(field[1]??'Not recorded');stream.push(t(55,y,9,label,true),t(225,y,9,value),line(48,y-9,547,y-9));y-=25;}
  if(table){y-=8;stream.push(t(48,y,11,table.heading||'Compensation details',true));y-=22;stream.push(`0.92 0.94 0.96 rg 48 ${y-6} 499 22 re f`,t(58,y,9,table.leftHeader||'Description',true),t(330,y,9,table.rightHeader||'Amount',true));y-=24;for(const row of table.rows){stream.push(t(58,y,9,row[0]),t(330,y,9,row[1]),line(48,y-8,547,y-8));y-=22;}}
  y-=10;for(const paragraph of paragraphs){for(const row of wrap(paragraph,94)){if(y<170)break;stream.push(t(48,y,8,row));y-=13;}y-=7;}
  stream.push(t(58,122,9,'For Sobhakrita Fintech Solutions Pvt. Ltd.',true),t(58,105,8,'Authorised Human Resources Representative'),line(58,145,210,145));
 }
 stream.push(t(380,122,8,'System generated document'),t(48,52,7,'This document is generated from records available in the employee portal. Contact HR if any detail requires correction.'));
 return assemblePdf(brandedPdfObjects(stream.join('\n')));
}
function makePayslipPdf(employee,payout){
 const money=value=>new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value||0));
 const period=payout.period_label||'Pay period',name=employee.full_name||'Employee',code=employee.employee_code||'Not recorded';
 const formatDate=value=>{const raw=dateKeyDb(value);return /^\d{4}-\d{2}-\d{2}$/.test(raw)?`${raw.slice(8,10)}/${raw.slice(5,7)}/${raw.slice(0,4)}`:(raw||'Not recorded');};
 const paymentDate=formatDate(payout.payment_date),joiningDate=formatDate(employee.date_of_joining);
 const reference=payout.reference||'Not recorded',status=payout.status||'Not recorded';
 const gross=Number(payout.gross_amount||0),deductions=Number(payout.deductions||0),net=Number(payout.net_amount??(gross-deductions));
 const text=(x,y,size,value,bold=false,font=null)=>`0.10 0.13 0.18 rg BT /${font||(bold?'F2':'F1')} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`;
 const line=(x1,y1,x2,y2,color='0.80 0.84 0.88',width=0.7)=>`${color} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`;
 const fill=(x,y,w,h,color)=>`${color} rg ${x} ${y} ${w} ${h} re f`;
 const stroke=(x,y,w,h,color='0.82 0.86 0.90')=>`${color} RG 0.8 w ${x} ${y} ${w} ${h} re S`;
 const wrap=(value,max=34)=>{const words=String(value??'Not recorded').split(/\s+/);const lines=[];let current='';for(const word of words){const next=(current+' '+word).trim();if(next.length>max&&current){lines.push(current);current=word;}else current=next;}if(current)lines.push(current);return lines;};
 const right=(edge,y,size,value,bold=false)=>{const str=String(value);const width=[...str].reduce((n,ch)=>n+(ch===' '?2.35:4.85),0)*size/9;return text(Math.max(42,edge-width-5),y,size,str,bold);};
 const amountWords=value=>{const n=Math.max(0,Math.floor(Number(value)||0));if(!n)return 'Zero';const ones=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];const under100=x=>x<20?ones[x]:tens[Math.floor(x/10)]+(x%10?' '+ones[x%10]:'');const under1000=x=>(x>=100?ones[Math.floor(x/100)]+' Hundred'+(x%100?' ':''):'')+(x%100?under100(x%100):'');let x=n,out=[];for(const [unit,size] of [['Crore',10000000],['Lakh',100000],['Thousand',1000]]){const q=Math.floor(x/size);if(q){out+=(out?' ':'')+under1000(q)+' '+unit;x%=size;}}if(x)out+=(out?' ':'')+under1000(x);return out;};
 const grossYtd=payout.gross_ytd==null?'Not recorded':money(payout.gross_ytd),deductionsYtd=payout.deductions_ytd==null?'Not recorded':money(payout.deductions_ytd);
 const earnings=Array.isArray(payout.earning_items)&&payout.earning_items.length?payout.earning_items.map(v=>({label:String(v.label||'Earning'),amount:Number(v.amount||0),ytd:v.ytd==null?'—':money(v.ytd)})):[{label:'Gross earnings',amount:gross,ytd:grossYtd}];
 const deductionItems=Array.isArray(payout.deduction_items)&&payout.deduction_items.length?payout.deduction_items.map(v=>({label:String(v.label||'Deduction'),amount:Number(v.amount||0),ytd:v.ytd==null?'—':money(v.ytd)})):[{label:'Total deductions',amount:deductions,ytd:deductionsYtd}];
 const stream=[brandedPdfPrefix()];
 // Header mirrors the supplied Zoho-style salary slip: company mark at left,
 // pay-period title/date at right, with a restrained divider beneath.
 stream.push(text(408,811,8,'PAYSLIP FOR THE MONTH',true),right(545,790,13,period,true),line(48,780,547,780));
 stream.push(text(50,720,9,'EMPLOYEE SUMMARY',true));
 // Employee summary occupies the left two-thirds; the net-pay card is separate.
 const summary=[['Employee Name',name],['Designation',employee.job_title||'Not recorded'],['Employee ID',code],['Date of Joining',joiningDate],['Pay Period',period],['Pay Date',paymentDate]];
 let sy=696;
 for(const [label,value] of summary){stream.push(text(52,sy,8.5,label),text(164,sy,8.5,':'),text(176,sy,8.5,wrap(value,42)[0]));const extra=wrap(value,42).slice(1);extra.forEach((v,i)=>stream.push(text(176,sy-(i+1)*10,8,v)));sy-=22+Math.max(0,wrap(value,42).length-1)*9;}
 // Net pay panel uses a clear pale-green total and compact attendance facts.
 stream.push(fill(365,600,182,128,'0.94 0.98 0.95'),stroke(365,600,182,128,'0.78 0.85 0.80'),fill(365,679,182,49,'0.91 0.98 0.93'));
 stream.push(fill(380,689,3,27,'0.30 0.78 0.43'),text(392,706,17,`INR ${money(net)}`,true),text(392,688,8,'EMPLOYEE NET PAY'));
 stream.push(line(378,671,534,671,'0.82 0.87 0.83',0.6),text(380,651,8,'Paid Days'),right(532,651,8,payout.paid_days==null?'Not recorded':String(payout.paid_days)),text(380,629,8,'LOP Days'),right(532,629,8,payout.lop_days==null?'Not recorded':String(payout.lop_days)));
 stream.push(line(48,560,547,560,'0.73 0.79 0.84',0.7));
 // Statutory identifiers: only display values that exist in the employee record.
 stream.push(text(52,536,8.5,'PF A/C Number'),text(143,536,8.5,':'),text(155,536,8.5,employee.pf_account_number||'Not recorded'),text(337,536,8.5,'UAN'),text(378,536,8.5,':'),text(390,536,8.5,employee.uan_number||'Not recorded'));
 stream.push(line(48,518,547,518,'0.83 0.86 0.89',0.6));
 // Two side-by-side item tables follow the reference. Existing payroll records
 // currently hold aggregate gross/deduction totals, so we never invent splits.
 const tableTop=495,tableBottom=315,tableH=180,leftX=48,leftW=248,rightX=299,rightW=248;
 stream.push(fill(leftX,tableTop-tableH,leftW,tableH,'1 1 1'),stroke(leftX,tableTop-tableH,leftW,tableH),fill(rightX,tableTop-tableH,rightW,tableH,'1 1 1'),stroke(rightX,tableTop-tableH,rightW,tableH));
 stream.push(fill(leftX,tableTop-28,leftW,28,'0.96 0.97 0.98'),fill(rightX,tableTop-28,rightW,28,'0.96 0.97 0.98'));
 const headers=(x,title)=>[text(x+10,tableTop-18,7.5,title,true),right(x+177,tableTop-18,7.5,'AMOUNT',true),right(x+238,tableTop-18,7.5,'YTD',true)];
 stream.push(...headers(leftX,'EARNINGS'),...headers(rightX,'DEDUCTIONS'));
 const drawRows=(items,x,total,label)=>{let yy=tableTop-49;const maxRows=4;for(const item of items.slice(0,maxRows)){const labelLines=wrap(item.label,24).slice(0,2);labelLines.forEach((v,i)=>stream.push(text(x+10,yy-i*9,7.4,v)));stream.push(right(x+177,yy,7.4,`INR ${money(item.amount)}`,true),right(x+238,yy,7.2,['—','Not recorded'].includes(item.ytd)?item.ytd:`INR ${item.ytd}`));yy-=Math.max(27,labelLines.length*10+12);}
   const totalY=tableTop- tableH+16;stream.push(fill(x,totalY-7,x===leftX?leftW:rightW,25,'0.96 0.97 0.98'),text(x+10,totalY+2,7.5,label,true),right(x+177,totalY+2,7.5,`₹${money(total)}`,true));};
 drawRows(earnings,leftX,gross,'Gross Earnings');drawRows(deductionItems,rightX,deductions,'Total Deductions');
 // Net payable summary, amount in words and the single employer signatory.
 stream.push(stroke(48,260,499,43,'0.80 0.84 0.89'),fill(48,260,499,43,'0.985 0.995 0.988'),fill(465,260,82,43,'0.91 0.98 0.93'));
 stream.push(text(58,285,9,'TOTAL NET PAYABLE',true),text(58,270,7.5,'Gross Earnings - Total Deductions'),right(538,276,9,`INR ${money(net)}`,true));
 stream.push(text(52,233,7.5,'AMOUNT IN WORDS',true),text(151,233,8,`Indian Rupees ${amountWords(net)} Only`,true));
 stream.push(line(48,201,547,201,'0.82 0.85 0.88',0.6));
 stream.push(text(52,165,8,'For Sobhakrita Fintech Solutions Pvt. Ltd.',true),text(52,149,7.5,'Authorised payroll document'));
 stream.push(text(385,170,15,'Shalini P',false,'F3'),text(385,152,8,'Managing Director',true),text(385,139,7,'Sobhakrita Fintech Solutions Pvt. Ltd.'));
 stream.push(line(48,105,547,105,'0.82 0.85 0.88',0.6),text(126,80,7.5,'This is a system-generated payslip.'));
 stream.push(text(48,51,6.5,`Payment status: ${status}  |  Reference: ${reference}`),text(48,37,6.5,'Contact Human Resources if any recorded detail requires correction.'));
 return assemblePdf(brandedPdfObjects(stream.join('\n')));
}
function zipCrc32(buf){let crc=0xffffffff;for(const byte of buf){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function makeZip(entries){const locals=[],centrals=[];let offset=0;for(const entry of entries){const name=Buffer.from(entry.name),data=entry.data,compressed=zlib.deflateRawSync(data),crc=zipCrc32(data);const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0,6);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);locals.push(local,name,compressed);const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0,8);central.writeUInt16LE(8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);centrals.push(central,name);offset+=local.length+name.length+compressed.length;}const centralSize=centrals.reduce((n,b)=>n+b.length,0),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);return Buffer.concat([...locals,...centrals,end]);}


function xmlEscape(value){return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');}
function makePayoutXlsx(rows,employee){
 const cols=['Period','Payment date','Gross amount','Deductions','Net payout','Status','Reference'];
 const data=[['Sobhakrita Fintech Solutions'],[`Employee: ${employee.full_name}`],cols,...rows.map(r=>[r.period_label,dateKeyDb(r.payment_date),Number(r.gross_amount||0),Number(r.deductions||0),Number(r.net_amount||0),r.status,r.reference||''])];
 const cell=(v)=>typeof v==='number'?`<c t="n"><v>${v}</v></c>`:`<c t="inlineStr"><is><t>${xmlEscape(v)}</t></is></c>`;
 const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${data.map((row,i)=>`<row r="${i+1}">${row.map(cell).join('')}</row>`).join('')}</sheetData></worksheet>`;
 const files=[{name:'[Content_Types].xml',data:Buffer.from('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')},{name:'_rels/.rels',data:Buffer.from('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},{name:'xl/workbook.xml',data:Buffer.from('<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Payslips" sheetId="1" r:id="rId1"/></sheets></workbook>')},{name:'xl/_rels/workbook.xml.rels',data:Buffer.from('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')},{name:'xl/worksheets/sheet1.xml',data:Buffer.from(sheet)}];return makeZip(files);
}
function makePayoutDoc(rows,employee){const html=`<!doctype html><html><head><meta charset="utf-8"><title>Payslips</title><style>body{font:11pt Arial;color:#17212b}h1{font-size:18pt}table{border-collapse:collapse;width:100%;margin:14px 0 28px}td,th{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#edf2f7}.net{font-weight:bold}</style></head><body><h1>Sobhakrita Fintech Solutions</h1><p>Employee: ${xmlEscape(employee.full_name)} · ${xmlEscape(employee.employee_code||'')}</p>${rows.map(r=>`<h2>Payslip — ${xmlEscape(r.period_label)}</h2><table><tr><th>Payment date</th><td>${xmlEscape(dateKeyDb(r.payment_date)||'—')}</td></tr><tr><th>Gross amount</th><td>INR ${Number(r.gross_amount||0).toFixed(2)}</td></tr><tr><th>Deductions</th><td>INR ${Number(r.deductions||0).toFixed(2)}</td></tr><tr class="net"><th>Net payout</th><td>INR ${Number(r.net_amount||0).toFixed(2)}</td></tr><tr><th>Status</th><td>${xmlEscape(r.status)}</td></tr><tr><th>Reference</th><td>${xmlEscape(r.reference||'—')}</td></tr></table>`).join('')}<p>This document is generated from payroll records stored in the employee portal. It is not a bank transfer confirmation.</p></body></html>`;return Buffer.from(html);}
function dateKeyDb(value){return value instanceof Date?value.toISOString().slice(0,10):String(value||'').slice(0,10);}
function accountType(role){return ['customer','employee','admin'].includes(role)?role:'system';}
// Profile photos are stored outside the database and keyed by account type + id.
const AVATAR_TYPES={ 'image/jpeg':['.jpg','.jpeg'], 'image/png':['.png'], 'image/webp':['.webp'] };
function avatarDir(){return path.join(process.env.SOBHAKRITA_UPLOAD_DIR||path.join(__dirname,'private-storage'),'avatars');}
function avatarFor(role,id){const dir=avatarDir();for(const [mime,exts] of Object.entries(AVATAR_TYPES)){for(const ext of exts){const file=path.join(dir,`${role}-${id}${ext}`);try{const stat=fs.statSync(file);if(stat.isFile())return {path:file,mime,version:Math.round(stat.mtimeMs)};}catch{}}}return null;}
async function audit(u,action,type,id,details={}){try{await db().execute('INSERT INTO audit_logs(actor_user_id,actor_user_type,action,entity_type,entity_id,ip_address,details_json) VALUES(?,?,?,?,?,?,?)',[u?.id||null,accountType(u?.role),action,type,id||null,null,JSON.stringify(details)]);}catch(e){console.error('[audit]',e.message);}}
// In-app notifications for customers. Failures never block the main action.
async function notifyCustomer(conn,customerId,applicationId,eventKey,detail,queryId=null){if(!customerId)return;try{await conn.execute("INSERT INTO notifications(user_id,user_type,application_id,query_id,channel,event_key,status,detail,is_read,sent_at) VALUES(?,'customer',?,?,'in_app',?,'Sent',?,0,NOW())",[customerId,applicationId||null,queryId||null,eventKey,String(detail||'').slice(0,1000)]);}catch(e){logger.warn('notification.customer.failed',{error:e.message,eventKey});}}
async function notifyEmployee(conn,employeeId,applicationId,eventKey,detail,queryId=null){if(!employeeId)return;try{await conn.execute('INSERT INTO employee_notifications(employee_id,application_id,query_id,event_key,detail) VALUES(?,?,?,?,?)',[employeeId,applicationId||null,queryId||null,eventKey,String(detail||'').slice(0,1000)]);}catch(e){logger.warn('notification.employee.failed',{error:e.message,eventKey});}}
async function sendPortalEmail(to,subject,textBody,attachments=[]){if(!to||!String(to).includes('@'))return false;try{const password=process.env.SMTP_PASSWORD;if(!password||!CONFIG.smtp?.host||!CONFIG.smtp?.user){logger.warn('portal.email.not_configured',{to,event:subject});return false;}const nodemailer=require('nodemailer');const transporter=nodemailer.createTransport({host:CONFIG.smtp.host,port:CONFIG.smtp.port,secure:CONFIG.smtp.secure,requireTLS:!CONFIG.smtp.secure,auth:{user:CONFIG.smtp.user,pass:password}});await transporter.sendMail({from:CONFIG.smtp.from||CONFIG.smtp.user,to,subject,text:textBody,attachments});return true;}catch(error){logger.warn('portal.email.failed',{to,subject,error:error.message});return false;}}
async function appAccess(u,id){const [r]=await db().execute('SELECT * FROM applications WHERE id=?',[id]);const a=r[0];if(!a)fail(404,'Application not found.');if(u.role==='customer'&&Number(a.customer_id)!==Number(u.id))fail(404,'Application not found.');if(u.role==='employee'&&Number(a.assigned_employee_id)!==Number(u.id))fail(403,'This application is not assigned to you.');return a;}
async function passwordHash(password){const salt=crypto.randomBytes(16).toString('hex');const key=await scrypt(password,salt,64);return `scrypt$${salt}$${key.toString('hex')}`;}
async function passwordVerify(password,encoded){try{const [kind,salt,hex]=String(encoded).split('$');if(kind==='scrypt'){const key=await scrypt(password,salt,64);return crypto.timingSafeEqual(key,Buffer.from(hex,'hex'));}return false;}catch{return false;}}
async function auth(req,res){if(req.method!=='POST')return json(res,405,{ok:false,error:'Method not allowed.'});const b=await body(req,64*1024);const action=String(b.action||'');logger.info('auth.action.started',{requestId:logger.requestId(req),route:'/api/auth',action:action||'unknown',method:req.method});const conn=db();
 if(action==='register'){
  const name=String(b.name||'').trim(),phone=String(b.phone||'').replace(/\D/g,''),email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');
  if(name.length<2||name.length>120)fail(422,'Enter your full name.');if(phone.length<10||phone.length>15)fail(422,'Enter a valid mobile number.');if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(422,'Enter a valid email address.');if(password.length<10)fail(422,'Use a password with at least 10 characters.');
  try{const [r]=await conn.execute('INSERT INTO customers(full_name,email,phone,password_hash) VALUES(?,?,?,?)',[name,email||null,phone,await passwordHash(password)]);const prior=await getSession(req,res);if(prior){const priorHash=crypto.createHash('sha256').update(prior.id).digest('hex');await conn.execute('DELETE FROM auth_sessions WHERE token_hash=?',[priorHash]);}const s=await createSession(req,res,{id:r.insertId,role:'customer'});await audit(s.user,'account.register','customer',r.insertId);return json(res,201,{ok:true,user:{id:r.insertId,full_name:name,email,phone,role:'customer'},redirect:'/portal/customer.html'});}catch(e){if(e.code==='ER_DUP_ENTRY')fail(409,'An account already exists with this mobile number or email. Please sign in.');throw e;}
 }
 if(action==='login'){
  const type=String(b.accountType||'customer'),identity=String(b.identity||'').trim().toLowerCase(),phone=identity.replace(/\D/g,''),password=String(b.password||'');if(!['customer','employee'].includes(type))fail(422,'Choose customer or employee/admin sign-in.');if(!identity||!password)fail(422,'Enter your mobile/email and password.');const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim();const key=ip+'|'+type+'|'+identity;const attempt=loginAttempts.get(key);if(attempt&&attempt.until>Date.now()&&attempt.count>=10)fail(429,'Too many sign-in attempts. Wait 15 minutes and try again.');let rows,role;
  if(type==='customer'){[rows]=await conn.execute('SELECT id,full_name,email,phone,password_hash,is_active FROM customers WHERE LOWER(email)=? OR phone=? OR RIGHT(phone,10)=? LIMIT 1',[identity,phone,phone.slice(-10)]);role='customer';}else{[rows]=await conn.execute("SELECT id,full_name,email,phone,password_hash,role,is_active,must_change_password FROM employees WHERE LOWER(email)=? OR phone=? OR RIGHT(phone,10)=? LIMIT 1",[identity,phone,phone.slice(-10)]);role=rows[0]?.role;}
  const u=rows[0];if(!u||!u.is_active||!await passwordVerify(password,u.password_hash)){const prev=loginAttempts.get(key);const next=(!prev||prev.until<Date.now())?{count:1,until:Date.now()+15*60*1000}:{count:prev.count+1,until:prev.until};loginAttempts.set(key,next);fail(401,'The sign-in details are incorrect or the account is inactive.');}loginAttempts.delete(key);const old=await getSession(req,res);if(old){const oldHash=crypto.createHash('sha256').update(old.id).digest('hex');await conn.execute('DELETE FROM auth_sessions WHERE token_hash=?',[oldHash]);}const s=await createSession(req,res,{id:u.id,role});await conn.execute(`UPDATE ${role==='customer'?'customers':'employees'} SET last_login_at=NOW() WHERE id=?`,[u.id]);await audit(s.user,'account.login',role,u.id);return json(res,200,{ok:true,user:{id:u.id,name:u.full_name,email:u.email,phone:u.phone,role,must_change_password:!!u.must_change_password},redirect:{customer:'/portal/customer.html',employee:'/portal/employee.html',admin:'/portal/admin.html'}[role]});
 }
 if(action==='logout'){const u=await currentUser(req,res);if(u)await audit(u,'account.logout',u.role,u.id);await destroySession(req,res);return json(res,200,{ok:true});}
 if(action==='change-password'){const u=await currentUser(req,res);if(!u)fail(401,'Please sign in to continue.');const old=String(b.currentPassword||''),next=String(b.newPassword||'');if(next.length<12)fail(422,'Use a new password with at least 12 characters.');const table=u.role==='customer'?'customers':'employees';const [rows]=await conn.execute(`SELECT password_hash FROM ${table} WHERE id=?`,[u.id]);if(!rows[0]||!await passwordVerify(old,rows[0].password_hash))fail(401,'Current password is incorrect.');await conn.execute(`UPDATE ${table} SET password_hash=?${table==='employees'?',must_change_password=0':''} WHERE id=?`,[await passwordHash(next),u.id]);await audit(u,'account.password_change',table,u.id);return json(res,200,{ok:true,message:'Password updated.'});}
 fail(400,'Unknown authentication action.');
}
async function me(req,res){const u=await currentUser(req,res);if(!u)fail(401,'Please sign in to continue.');const avatar=avatarFor(u.role,u.id);return json(res,200,{ok:true,user:{id:u.id,full_name:u.full_name,email:u.email,phone:u.phone,role:u.role,must_change_password:!!u.must_change_password,photo:!!avatar,photo_version:avatar?avatar.version:0}});}
async function portal(req,res,url){const u=await currentUser(req,res);if(!u)fail(401,'Please sign in to continue.');const role=u.role,uid=Number(u.id),isStaff=['employee','admin'].includes(role),isAdmin=role==='admin';const q=url.searchParams;const b=req.method==='GET'?Object.fromEntries(q.entries()):await body(req,2*1024*1024);const a=String(b.action||q.get('action')||'');logger.info('portal.action.started',{requestId:logger.requestId(req),route:'/api/portal',action:a||'unknown',role,method:req.method});const conn=db();
 if(a==='search-customers'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const term=String(q.get('term')||'').trim().slice(0,100);
  if(term.length<2)return json(res,200,{ok:true,customers:[]});
  const like='%'+term.replace(/[\\%_]/g,'\\$&')+'%';
  const [customers]=await conn.execute('SELECT id,full_name,phone,email FROM customers WHERE is_active=1 AND (full_name LIKE ? OR phone LIKE ? OR email LIKE ?) ORDER BY full_name LIMIT 20',[like,like,like]);
  return json(res,200,{ok:true,customers});
 }
 if(a==='search-application-records'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const term=String(q.get('term')||'').trim().slice(0,100);
  if(term.length<2)return json(res,200,{ok:true,applications:[]});
  const like='%'+term.replace(/[\\%_]/g,'\\$&')+'%';
  const digits=term.replace(/\D/g,'');
  const phoneLike='%'+(digits||term).replace(/[\\%_]/g,'\\$&')+'%';
  const numeric=/^\d+$/.test(term)?Number(term):0;
  const normalizedNeedle=term.toUpperCase().replace(/\s+/g,'');
  const needsPii=/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedNeedle)||/^\d{4}\s?\d{4}\s?\d{4}$/.test(term);
  const assignedOnly=role==='employee'; // Employees may search only their own assigned applications; administrators can search all records.
  const base=`SELECT a.id,a.reference_number,a.customer_id,a.application_type,a.product_name,a.customer_name,a.phone,a.email,a.status,a.priority,a.submitted_at,a.updated_at,a.assigned_employee_id,a.encrypted_payload,a.payload_json,c.full_name registered_customer_name,c.phone registered_customer_phone,c.email registered_customer_email FROM applications a LEFT JOIN customers c ON c.id=a.customer_id`;
  const sql=needsPii?`${base} WHERE (?=0 OR a.assigned_employee_id=?) ORDER BY a.submitted_at DESC LIMIT 5000`:`${base} WHERE (a.reference_number LIKE ? OR a.customer_name LIKE ? OR a.phone LIKE ? OR a.email LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR (? > 0 AND a.id=?)) AND (?=0 OR a.assigned_employee_id=?) ORDER BY a.submitted_at DESC LIMIT 5000`;
  const [rows]=needsPii?await conn.execute(sql,[assignedOnly?1:0,uid]):await conn.execute(sql,[like,like,phoneLike,like,like,phoneLike,like,numeric,numeric,assignedOnly?1:0,uid]);
  const needle=normalizedNeedle;
  const matches=[];
  for(const row of rows){
   let applicant=null;
   if(needsPii){try{
    if(row.encrypted_payload){if(/^[a-f0-9]{64}$/i.test(String(process.env.APPLICATION_PII_ENCRYPTION_KEY||''))){const privateData=decryptApplicationPii(row.encrypted_payload);applicant=privateData?.applicant||null;}}
    else {let saved=row.payload_json;if(typeof saved==='string')saved=JSON.parse(saved||'{}');applicant=saved?.applicant||null;}
   }catch(error){logger.warn('application.search.pii_unavailable',{applicationId:row.id,error:error.message});}}
   const pan=String(applicant?.panNumber||'').toUpperCase().replace(/\s+/g,'');
   const aadhaar=String(applicant?.aadhaarNumber||'').replace(/\D/g,'');
   const mobile=String(applicant?.mobile||row.phone||'').replace(/\D/g,'');
   const isDirect=String(row.id)===term||String(row.reference_number||'').toUpperCase().includes(term.toUpperCase())||String(row.customer_name||'').toLowerCase().includes(term.toLowerCase())||String(row.registered_customer_name||'').toLowerCase().includes(term.toLowerCase())||String(row.phone||'').includes(term)||String(row.registered_customer_phone||'').includes(term)||String(row.email||'').toLowerCase().includes(term.toLowerCase())||String(row.registered_customer_email||'').toLowerCase().includes(term.toLowerCase());
   if(isDirect|| (pan&&pan.includes(needle)) || (aadhaar&&aadhaar.includes(term.replace(/\D/g,''))&&/\d/.test(term)) || (mobile&&mobile.includes(term.replace(/\D/g,''))&&/\d/.test(term))){
    matches.push({id:row.id,reference_number:row.reference_number,application_type:row.application_type,product_name:row.product_name,customer_name:row.customer_name||row.registered_customer_name||applicant?.fullName||'—',phone:row.phone||applicant?.mobile||'',status:row.status,submitted_at:row.submitted_at,assigned_employee_id:row.assigned_employee_id});
    if(matches.length>=50)break;
   }
  }
  return json(res,200,{ok:true,applications:matches});
 }
 if(a==='customer-profile'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const customerId=Number(q.get('customerId'));
  if(!Number.isSafeInteger(customerId)||customerId<1)fail(422,'Select a valid customer.');
  const [customerRows]=await conn.execute('SELECT id,full_name,phone,email FROM customers WHERE id=? AND is_active=1',[customerId]);
  const customer=customerRows[0];if(!customer)fail(404,'Customer not found.');
  const [recent]=await conn.execute("SELECT encrypted_payload,payload_json FROM applications WHERE customer_id=? AND application_type='loan' ORDER BY submitted_at DESC,id DESC LIMIT 1",[customerId]);
  let applicant=null;
  if(recent[0]){
   try{
    if(recent[0].encrypted_payload){const privateData=decryptApplicationPii(recent[0].encrypted_payload);applicant=privateData?.applicant||null;}
    else {let saved=recent[0].payload_json;if(typeof saved==='string')saved=JSON.parse(saved||'{}');applicant=saved?.applicant||null;}
   }catch(error){logger.warn('customer.profile.prefill_unavailable',{customerId,error:error.message});}
  }
  if(applicant){const allowed=['fullName','panNumber','aadhaarNumber','dob','gender','mobile','email','currentAddress','currentStreet','currentHouseNumber','district','mandal','pincode','city','state','residenceType','sameAsCurrentAddress','permanentAddress','permanentStreet','permanentHouseNumber','permanentDistrict','permanentMandal','permanentPincode','permanentCity','permanentState'];applicant=Object.fromEntries(allowed.filter(key=>applicant[key]!==undefined&&applicant[key]!==null).map(key=>[key,applicant[key]]));}
  return json(res,200,{ok:true,customer,applicant});
 }
 if(a==='customer-applications'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const customerId=Number(q.get('customerId'));
  if(!Number.isSafeInteger(customerId)||customerId<1)fail(422,'Select a valid customer.');
  const [customerRows]=await conn.execute('SELECT id,full_name,phone,email FROM customers WHERE id=? AND is_active=1',[customerId]);
  if(!customerRows[0])fail(404,'Customer not found.');
  const [applications]=await conn.execute('SELECT id,reference_number,application_type,product_name,customer_name,phone,email,status,priority,submitted_at,updated_at,assigned_employee_id FROM applications WHERE customer_id=? ORDER BY submitted_at DESC LIMIT 500',[customerId]);
  return json(res,200,{ok:true,customer:customerRows[0],applications});
 }
 if(a==='applications'&&req.method==='GET'){let sql='SELECT a.id,a.reference_number,a.application_type,a.product_name,a.customer_name,a.phone,a.email,a.status,a.priority,a.submitted_at,a.updated_at,a.assigned_employee_id FROM applications a',w=[],p=[];if(role==='customer'){w.push('a.customer_id=?');p.push(uid)}else if(role==='employee'){w.push('a.assigned_employee_id=?');p.push(uid)}if(b.status){w.push('a.status=?');p.push(b.status)}if(b.type){w.push('a.application_type=?');p.push(b.type)}if(w.length)sql+=' WHERE '+w.join(' AND ');sql+=' ORDER BY a.submitted_at DESC LIMIT 500';const [rows]=await conn.execute(sql,p);return json(res,200,{ok:true,applications:rows});}
 if(a==='application'&&req.method==='GET'){let app;if(isStaff&&q.get('staffSearch')==='1'){const [rows]=await conn.execute('SELECT * FROM applications WHERE id=?',[Number(b.id)]);app=rows[0];if(!app)fail(404,'Application not found.');}else app=await appAccess(u,Number(b.id));let hs="SELECT h.*,COALESCE(c.full_name,e.full_name,'System') actor_name FROM application_history h LEFT JOIN customers c ON h.actor_user_type='customer' AND c.id=h.actor_user_id LEFT JOIN employees e ON h.actor_user_type IN ('employee','admin') AND e.id=h.actor_user_id WHERE h.application_id=?";if(role==='customer')hs+=" AND h.visibility='customer'";hs+=' ORDER BY h.created_at DESC';const [history]=await conn.execute(hs,[app.id]);const [documents]=await conn.execute('SELECT r.*,d.id document_id,d.original_name,d.created_at uploaded_at FROM document_requests r LEFT JOIN documents d ON d.id=(SELECT MAX(d2.id) FROM documents d2 WHERE d2.request_id=r.id) WHERE r.application_id=? ORDER BY r.created_at DESC',[app.id]);const [applicationDocuments]=await conn.execute('SELECT id document_id,application_id,original_name,category document_name,created_at uploaded_at,mime_type,size_bytes FROM documents WHERE application_id=? AND request_id IS NULL ORDER BY created_at DESC',[app.id]);const requestSql=role==='customer'?"SELECT id,reference_number,subject,category,status,priority,created_at,updated_at FROM queries WHERE application_id=? AND customer_id=? AND status<>'Closed' ORDER BY updated_at DESC":"SELECT id,reference_number,subject,category,status,priority,created_at,updated_at FROM queries WHERE application_id=? AND status<>'Closed' ORDER BY updated_at DESC";const [openRequests]=await conn.execute(requestSql,role==='customer'?[app.id,Number(u.id)]:[app.id]);let visibleApplication={...app};delete visibleApplication.encrypted_payload;
if(app.encrypted_payload){try{const privateApplicant=decryptApplicationPii(app.encrypted_payload);let parsed=app.payload_json;if(typeof parsed==='string')parsed=JSON.parse(parsed||'{}');if(privateApplicant?.applicant)parsed={...parsed,applicant:privateApplicant.applicant,loanDetails:privateApplicant.loanDetails||{}};visibleApplication={...visibleApplication,payload_json:parsed};}catch(error){console.error('[application-pii-decrypt]',error.message);fail(503,'Secure application details are temporarily unavailable. Please contact the administrator.');}}
if(role==='customer'){const {lender_id,...customerSafe}=visibleApplication;visibleApplication=customerSafe;}
else {const [lenderRows]=await conn.execute('SELECT name FROM lenders WHERE id=?',[app.lender_id||0]);visibleApplication={...visibleApplication,lender_name:lenderRows[0]?.name||null};}
const [assignmentHistory]=isStaff?await conn.execute('SELECT h.*,p.full_name previous_employee_name,n.full_name new_employee_name FROM application_assignment_history h LEFT JOIN employees p ON p.id=h.previous_employee_id LEFT JOIN employees n ON n.id=h.new_employee_id WHERE h.application_id=? ORDER BY h.created_at DESC',[app.id]):[[]];return json(res,200,{ok:true,application:visibleApplication,history,assignmentHistory,documents,applicationDocuments,openRequests});}
 if(a==='assign'&&req.method==='POST'){if(!isAdmin)fail(403,'Only administrators can assign applications.');const id=Number(b.id),employeeId=Number(b.employeeId);const app=await appAccess(u,id);const [emps]=await conn.execute("SELECT id FROM employees WHERE id=? AND role='employee' AND is_active=1",[employeeId]);if(!emps[0])fail(422,'Select an active employee.');await conn.beginTransaction();try{await conn.execute("UPDATE applications SET assigned_employee_id=?,status=IF(status='Submitted','Assigned',status) WHERE id=?",[employeeId,id]);await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,?,?,'assigned',?,?,?,'customer')",[id,uid,role,app.assigned_employee_id?String(app.assigned_employee_id):null,String(employeeId),String(b.note||'').slice(0,2000)]);await conn.execute("INSERT INTO application_assignment_history(application_id,previous_employee_id,new_employee_id,changed_by,changed_by_type,reason) VALUES(?,?,?,?,?,?)",[id,app.assigned_employee_id||null,employeeId,uid,role,String(b.note||'Initial assignment').slice(0,500)]);await conn.commit();}catch(e){await conn.rollback();throw e;}await notifyCustomer(conn,app.customer_id,id,'application.assigned',`Your application ${app.reference_number} has been assigned to an advisor.`);await notifyEmployee(conn,employeeId,id,'application.assigned',`Application ${app.reference_number} has been assigned to you.`);await audit(u,'application.assign','application',id,{employeeId});return json(res,200,{ok:true});}
 if(a==='update-status'&&req.method==='POST'){if(!isStaff)fail(403,'Only authorized staff can update application status.');const id=Number(b.id),app=await appAccess(u,id),next=String(b.status||'');const allowed=['Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Disbursed','Rejected','Withdrawn','Closed'];if(!allowed.includes(next))fail(422,'Invalid application status.');if(['Approved','Disbursed','Rejected','Closed'].includes(next)&&!isAdmin)fail(403,'Only an administrator can record the final decision or close an application.');const transitions={'Submitted':['Assigned','Under Review','In Progress','Documents Required','On Hold','Withdrawn'],'Assigned':['Under Review','In Progress','Documents Required','On Hold','Withdrawn'],'Under Review':['In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Approved','Rejected','Withdrawn'],'In Progress':['Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','Withdrawn'],'Documents Required':['Awaiting Customer','Under Review','In Progress','Verification','On Hold','Withdrawn'],'Awaiting Customer':['Under Review','In Progress','Documents Required','Verification','On Hold','Withdrawn'],'Verification':['Under Review','In Progress','Documents Required','On Hold','Processing','Approved','Rejected','Withdrawn'],'On Hold':['Under Review','In Progress','Documents Required','Awaiting Customer','Verification','Processing','Withdrawn'],'Processing':['Documents Required','Verification','Forwarded to Lender','With Bank','On Hold','Withdrawn'],'Forwarded to Lender':['With Bank','Processing','On Hold','Withdrawn'],'With Bank':['Processing','Approved','Rejected','On Hold','Withdrawn'],'Approved':['Disbursed','Closed'],'Disbursed':['Closed'],'Rejected':['Closed'],'Withdrawn':['Closed'],'Closed':[]};if(next!==app.status&&!(transitions[app.status]||[]).includes(next))fail(422,'That status transition is not allowed.');await conn.beginTransaction();try{await conn.execute("UPDATE applications SET status=?,closed_at=IF(? IN ('Approved','Disbursed','Rejected','Withdrawn','Closed'),NOW(),NULL) WHERE id=?",[next,next,id]);await conn.execute('INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,?,?,\'status_changed\',?,?,?,\'customer\')',[id,uid,role,app.status,next,String(b.note||'').slice(0,2000)]);await notifyCustomer(conn,app.customer_id,id,'application.status',`Your application ${app.reference_number} is now ${next}.`);if(app.assigned_employee_id&&Number(app.assigned_employee_id)!==uid)await notifyEmployee(conn,app.assigned_employee_id,id,'application.status',`Application ${app.reference_number} status changed to ${next}.`);await conn.commit();}catch(e){await conn.rollback();throw e;}await audit(u,'application.status','application',id,{from:app.status,to:next});return json(res,200,{ok:true});}
 if(a==='request-document'&&req.method==='POST'){if(!isStaff)fail(403,'Only staff can request documents.');const id=Number(b.id),app=await appAccess(u,id),name=String(b.documentName||'').trim();if(!name||name.length>160)fail(422,'Enter a valid document name.');await conn.execute('INSERT INTO document_requests(application_id,requested_by,requested_by_type,document_name,instructions,due_at) VALUES(?,?,?,?,?,?)',[id,uid,role,name,String(b.instructions||'').slice(0,4000)||null,b.dueAt||null]);if(app.status!=='Documents Required')await conn.execute("UPDATE applications SET status='Documents Required' WHERE id=?",[id]);await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note) VALUES(?,?,?,'document_requested',?,?)",[id,uid,role,name,String(b.instructions||'').slice(0,2000)]);const requestMessage=`A new document was requested for ${app.reference_number}: ${name}.`;await notifyCustomer(conn,app.customer_id,id,'application.document_requested',requestMessage);const [[customerContact]]=await conn.execute('SELECT full_name,email FROM customers WHERE id=?',[app.customer_id]);if(customerContact?.email)await sendPortalEmail(customerContact.email,`Document requested · ${app.reference_number}`,`${customerContact.full_name||'Customer'},\n\n${requestMessage}\n${String(b.instructions||'').trim()}\n\nPlease sign in to your Sobhakrita customer portal and upload the requested document under this application.\n\nSobhakrita Fintech Solutions`);if(app.assigned_employee_id&&Number(app.assigned_employee_id)!==uid)await notifyEmployee(conn,app.assigned_employee_id,id,'application.document_requested',`A document request was added to ${app.reference_number}: ${name}.`);return json(res,201,{ok:true});}
 if(a==='review-document'&&req.method==='POST'){if(!isStaff)fail(403,'Only staff can review documents.');const rid=Number(b.requestId),decision=String(b.decision||'');if(!['Accepted','Rejected'].includes(decision))fail(422,'Invalid review decision.');const [rows]=await conn.execute('SELECT r.*,a.assigned_employee_id FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE r.id=?',[rid]);const r=rows[0];if(!r)fail(404,'Document request not found.');if(role==='employee'&&Number(r.assigned_employee_id)!==uid)fail(403,'This application is not assigned to you.');await conn.execute('UPDATE document_requests SET status=?,reviewed_by=?,reviewed_by_type=?,review_note=? WHERE id=?',[decision,uid,role,String(b.note||'').slice(0,2000)||null,rid]);await conn.execute('UPDATE documents SET review_status=? WHERE request_id=?',[decision,rid]);await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note) VALUES(?,?,?,'document_reviewed',?,?)",[r.application_id,uid,role,decision,String(b.note||'').slice(0,2000)]);const [[appInfo]]=await conn.execute('SELECT customer_id,reference_number FROM applications WHERE id=?',[r.application_id]);const reviewDetail=`Your ${r.document_name} for application ${appInfo?.reference_number||''} was marked ${decision.toLowerCase()}.${b.note?` ${String(b.note).slice(0,180)}`:''}`;await notifyCustomer(conn,appInfo?.customer_id,r.application_id,'application.document_reviewed',reviewDetail);const [[reviewCustomer]]=await conn.execute('SELECT email FROM customers WHERE id=?',[appInfo?.customer_id||0]);if(reviewCustomer?.email)await sendPortalEmail(reviewCustomer.email,`Document review update · ${appInfo?.reference_number||''}`,reviewDetail);if(r.assigned_employee_id&&Number(r.assigned_employee_id)!==uid)await notifyEmployee(conn,r.assigned_employee_id,r.application_id,'application.document_reviewed',`${r.document_name} for ${appInfo?.reference_number||'the application'} was marked ${decision.toLowerCase()}.`);return json(res,200,{ok:true});}
 if(a==='queries'&&req.method==='GET'){let sql="SELECT q.*,a.reference_number application_reference FROM queries q LEFT JOIN applications a ON a.id=q.application_id",w=[],p=[];if(role==='customer'){w.push('q.customer_id=?');p.push(uid)}else if(role==='employee'){w.push('q.assigned_employee_id=?');p.push(uid)}if(w.length)sql+=' WHERE '+w.join(' AND ');sql+=' ORDER BY q.updated_at DESC LIMIT 300';const [rows]=await conn.execute(sql,p);return json(res,200,{ok:true,queries:rows});}
 if(a==='create-query'&&req.method==='POST'){if(role!=='customer')fail(403,'Only customers can create a support query.');const subject=String(b.subject||'').trim(),message=String(b.message||'').trim();if(!subject||subject.length>180||!message)fail(422,'Enter a subject and message.');let appId=b.applicationId?Number(b.applicationId):null;if(appId){if(!Number.isSafeInteger(appId)||appId<1)fail(422,'Select a valid application.');await appAccess(u,appId);}const [r]=await conn.execute('INSERT INTO queries(customer_id,application_id,subject,category) VALUES(?,?,?,?)',[uid,appId,subject,String(b.category||'General').slice(0,60)]);const ref='SFSQ'+new Date().getFullYear()+String(r.insertId).padStart(6,'0');await conn.execute('UPDATE queries SET reference_number=? WHERE id=?',[ref,r.insertId]);await conn.execute('INSERT INTO query_messages(query_id,sender_user_id,sender_type,message_text) VALUES(?,?,?,?)',[r.insertId,uid,role,message.slice(0,10000)]);await audit(u,'query.create','query',r.insertId);await notifyCustomer(conn,uid,appId,'query.created',`We received your support request ${ref}. Our team will reply here.`,r.insertId);return json(res,201,{ok:true,referenceNumber:ref});}
 if(a==='query-messages'&&req.method==='GET'){const id=Number(b.id);const [qr]=await conn.execute('SELECT q.*,a.reference_number application_reference FROM queries q LEFT JOIN applications a ON a.id=q.application_id WHERE q.id=?',[id]);const query=qr[0];if(!query)fail(404,'Query not found.');if(role==='customer'&&Number(query.customer_id)!==uid)fail(404,'Query not found.');if(role==='employee'&&Number(query.assigned_employee_id)!==uid)fail(403,'This query is not assigned to you.');const [messages]=await conn.execute("SELECT m.*,COALESCE(c.full_name,e.full_name,m.sender_type) sender_name FROM query_messages m LEFT JOIN customers c ON m.sender_type='customer' AND c.id=m.sender_user_id LEFT JOIN employees e ON m.sender_type IN ('employee','admin') AND e.id=m.sender_user_id WHERE m.query_id=? ORDER BY m.created_at",[id]);return json(res,200,{ok:true,query,messages});}
 if(a==='reply-query'&&req.method==='POST'){const id=Number(b.id),message=String(b.message||'').trim();if(!message)fail(422,'Enter a message.');const [qr]=await conn.execute('SELECT * FROM queries WHERE id=?',[id]);const query=qr[0];if(!query)fail(404,'Query not found.');if(role==='customer'&&Number(query.customer_id)!==uid)fail(404,'Query not found.');if(role==='employee'&&Number(query.assigned_employee_id)!==uid)fail(403,'This query is not assigned to you.');await conn.execute('INSERT INTO query_messages(query_id,sender_user_id,sender_type,message_text) VALUES(?,?,?,?)',[id,uid,role,message.slice(0,10000)]);if(role==='customer'&&query.status==='Waiting for Customer')await conn.execute("UPDATE queries SET status='In Progress' WHERE id=?",[id]);if(role==='customer'){const detail=`Customer replied to support request ${query.reference_number}: ${message.slice(0,500)}`;if(query.assigned_employee_id){await notifyEmployee(conn,query.assigned_employee_id,query.application_id,'query.reply',detail,id);const [[employeeContact]]=await conn.execute('SELECT email FROM employees WHERE id=?',[query.assigned_employee_id]);if(employeeContact?.email)await sendPortalEmail(employeeContact.email,`Customer replied · ${query.reference_number}`,detail);}}else{const detail=`Your support request ${query.reference_number} has a new reply: ${message.slice(0,500)}`;await notifyCustomer(conn,query.customer_id,query.application_id,'query.reply',detail,id);const [[customerContact]]=await conn.execute('SELECT email FROM customers WHERE id=?',[query.customer_id]);if(customerContact?.email)await sendPortalEmail(customerContact.email,`New reply · ${query.reference_number}`,detail);}return json(res,201,{ok:true});}
 if(a==='update-query-status'&&req.method==='POST'){if(!isStaff)fail(403,'Only staff can update query status.');const id=Number(b.id),status=String(b.status||'');if(!['Open','In Progress','Waiting for Customer','Closed'].includes(status))fail(422,'Invalid query status.');const [qr]=await conn.execute('SELECT * FROM queries WHERE id=?',[id]);if(!qr[0])fail(404,'Query not found.');if(role==='employee'&&Number(qr[0].assigned_employee_id)!==uid)fail(403,'This query is not assigned to you.');await conn.execute('UPDATE queries SET status=?,closed_at=IF(?=\'Closed\',NOW(),NULL) WHERE id=?',[status,status,id]);if(role!=='customer'){const detail=`Your support request ${qr[0].reference_number} is now ${status}.`;await notifyCustomer(conn,qr[0].customer_id,qr[0].application_id,'query.status',detail,id);const [[customerContact]]=await conn.execute('SELECT email FROM customers WHERE id=?',[qr[0].customer_id]);if(customerContact?.email)await sendPortalEmail(customerContact.email,`Support request update · ${qr[0].reference_number}`,detail);}return json(res,200,{ok:true});}
 if(a==='assign-query'&&req.method==='POST'){if(!isAdmin)fail(403,'Only administrators can assign queries.');const id=Number(b.id),eid=Number(b.employeeId);const [emp]=await conn.execute("SELECT id,full_name,email,is_active FROM employees WHERE id=? AND role='employee' AND email NOT LIKE 'former-%@inactive.invalid'",[eid]);if(!emp[0])fail(422,'Select an employee with a retained contact email.');const [qr]=await conn.execute('SELECT id FROM queries WHERE id=?',[id]);if(!qr[0])fail(404,'Query not found.');await conn.execute('UPDATE queries SET assigned_employee_id=? WHERE id=?',[eid,id]);return json(res,200,{ok:true});}
 if(a==='team'&&req.method==='GET'){
  if(role!=='employee')fail(403,'Employee access required.');
  const [selfRows]=await conn.execute('SELECT id,team_name,manager_id FROM employees WHERE id=?',[uid]);
  const self=selfRows[0]; if(!self)fail(404,'Employee record not found.');
  const teamName=String(self.team_name||'Operations');
  const [reports]=await conn.execute('SELECT id FROM employees WHERE manager_id=? AND is_active=1 LIMIT 1',[uid]);
  const managerId=reports.length?uid:(self.manager_id||null);
  const [members]=await conn.execute("SELECT e.id,e.full_name,e.email,e.role,e.team_name,e.manager_id,e.job_title,m.full_name manager_name FROM employees e LEFT JOIN employees m ON m.id=e.manager_id WHERE (COALESCE(e.team_name,'Operations')=? OR e.id=? OR e.manager_id=?) AND e.is_active=1 ORDER BY (e.id=?) DESC,e.full_name",[teamName,Number(managerId||uid),uid,Number(managerId||uid)]);
  return json(res,200,{ok:true,teamName,managerId,members});
 }
 if(a==='leave-requests'&&req.method==='GET'){
  if(role!=='employee'&&role!=='admin')fail(403,'Employee or administrator access required.');
  const [rows]=role==='admin'?await conn.execute('SELECT l.*,e.full_name employee_name,m.full_name manager_name FROM leave_requests l JOIN employees e ON e.id=l.employee_id LEFT JOIN employees m ON m.id=l.manager_id ORDER BY l.created_at DESC LIMIT 500'):await conn.execute('SELECT l.*,e.full_name employee_name,m.full_name manager_name FROM leave_requests l JOIN employees e ON e.id=l.employee_id LEFT JOIN employees m ON m.id=l.manager_id WHERE l.employee_id=? OR l.manager_id=? ORDER BY l.created_at DESC LIMIT 200',[uid,uid]);
  const year=Number(q.get('year')||new Date().getFullYear());
  const [policyRows]=await conn.execute('SELECT leave_type,annual_days,prorate_by_joining_date FROM leave_policies WHERE is_active=1 ORDER BY sort_order,leave_type');
  const policyDefaults=[{leave_type:'Casual Leave',annual_days:12,prorate_by_joining_date:1},{leave_type:'Sick Leave',annual_days:12,prorate_by_joining_date:1},{leave_type:'Earned Leave',annual_days:15,prorate_by_joining_date:1},{leave_type:'Unpaid Leave',annual_days:null,prorate_by_joining_date:0}];
  const policies=policyRows.length?policyRows:policyDefaults;
  const [holidayRows]=await conn.execute("SELECT id,DATE_FORMAT(holiday_date,'%Y-%m-%d') AS date,holiday_name AS name FROM holidays WHERE YEAR(holiday_date)=? ORDER BY holiday_date",[year]);
  const holidays=holidayRows.length?holidayRows:[];
  let joiningDate=null;
  if(role==='employee'){const [emp]=await conn.execute('SELECT date_of_joining FROM employees WHERE id=?',[uid]);joiningDate=emp[0]?.date_of_joining?(emp[0].date_of_joining instanceof Date?emp[0].date_of_joining.toISOString().slice(0,10):String(emp[0].date_of_joining).slice(0,10)):null;}
  const balances=role==='employee'?policies.map(policy=>{const leaveType=policy.leave_type,annualEntitlement=policy.annual_days===null?null:Number(policy.annual_days);const joinedYear=joiningDate?Number(joiningDate.slice(0,4)):year;let entitlement=annualEntitlement;if(entitlement!==null&&Number(policy.prorate_by_joining_date)===1&&joiningDate&&joinedYear===year){const joinDay=new Date(`${joiningDate}T00:00:00Z`),yearStart=new Date(`${year}-01-01T00:00:00Z`),yearEnd=new Date(`${year+1}-01-01T00:00:00Z`);const employedDays=Math.max(0,Math.round((yearEnd-Math.max(joinDay,yearStart))/86400000));const yearDays=Math.round((yearEnd-yearStart)/86400000);entitlement=Math.round(entitlement*employedDays/yearDays*100)/100;}else if(entitlement!==null&&joiningDate&&joinedYear>year){entitlement=0;}const relevant=rows.filter(x=>Number(x.employee_id)===uid&&x.leave_type===leaveType&&String(x.start_date instanceof Date?x.start_date.toISOString().slice(0,10):x.start_date).slice(0,4)===String(year));const days=x=>Math.max(1,Math.round((new Date(x.end_date)-new Date(x.start_date))/86400000)+1);const approved=relevant.filter(x=>x.status==='Approved').reduce((n,x)=>n+days(x),0);const pending=relevant.filter(x=>x.status==='Pending').reduce((n,x)=>n+days(x),0);return {leaveType,annualEntitlement:entitlement,approvedDays:approved,pendingDays:pending,availableDays:entitlement===null?null:Math.max(0,entitlement-approved-pending)};}):[];
  return json(res,200,{ok:true,requests:rows,balances,holidays,policies:policies.map(p=>({leaveType:p.leave_type,annualDays:p.annual_days,prorateByJoiningDate:!!p.prorate_by_joining_date})),joiningDate,year});
 }
 if(a==='save-leave-policy'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Administrator access required.');
  const items=Array.isArray(b.policies)?b.policies:[];if(!items.length)fail(422,'Add at least one leave policy.');
  const allowed=['Casual Leave','Sick Leave','Earned Leave','Unpaid Leave','Other'];
  for(const item of items){const name=String(item.leaveType||'').trim();const days=item.annualDays===''||item.annualDays===null?null:Number(item.annualDays);if(!allowed.includes(name)||!(days===null&&name==='Unpaid Leave'||Number.isFinite(days)&&days>=0&&days<=365))fail(422,'Enter valid annual leave quotas.');await conn.execute('INSERT INTO leave_policies(leave_type,annual_days,prorate_by_joining_date,is_active,sort_order) VALUES(?,?,?,1,?) ON DUPLICATE KEY UPDATE annual_days=VALUES(annual_days),prorate_by_joining_date=VALUES(prorate_by_joining_date),is_active=1,sort_order=VALUES(sort_order)',[name,days,item.prorateByJoiningDate===false?0:1,allowed.indexOf(name)]);}
  await audit(u,'leave.policy.update','leave_policy',null,{count:items.length});return json(res,200,{ok:true});
 }
 if(a==='save-holiday'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Administrator access required.');const date=String(b.date||''),name=String(b.name||'').trim().slice(0,160);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!name)fail(422,'Enter a valid holiday date and name.');await conn.execute('INSERT INTO holidays(holiday_date,holiday_name,created_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE holiday_name=VALUES(holiday_name),created_by=VALUES(created_by)',[date,name,uid]);await audit(u,'holiday.upsert','holiday',null,{date,name});return json(res,200,{ok:true});
 }
 if(a==='delete-holiday'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Administrator access required.');const id=Number(b.id);if(!Number.isSafeInteger(id)||id<1)fail(422,'Choose a valid holiday.');await conn.execute('DELETE FROM holidays WHERE id=?',[id]);return json(res,200,{ok:true});
 }
 if(a==='cancel-leave-request'&&req.method==='POST'){
  if(role!=='employee')fail(403,'Only employees can cancel their own leave requests.');
  const id=Number(b.id);if(!Number.isSafeInteger(id)||id<1)fail(422,'Choose a valid leave request.');
  const [rows]=await conn.execute('SELECT * FROM leave_requests WHERE id=? AND employee_id=?',[id,uid]);const leave=rows[0];if(!leave)fail(404,'Leave request not found.');if(leave.status!=='Pending')fail(409,'Only unapproved (Pending) leave requests can be cancelled.');
  await conn.execute("UPDATE leave_requests SET status='Cancelled',remarks='Cancelled by employee before approval',reviewed_by=?,reviewed_at=NOW() WHERE id=?",[uid,id]);
  await notifyEmployee(conn,leave.manager_id,null,'leave.cancelled',`${u.full_name} cancelled a pending ${leave.leave_type} request (${leave.start_date} to ${leave.end_date}).`);
  await audit(u,'leave.request.cancel','leave_request',id);return json(res,200,{ok:true});
 }
 if(a==='create-leave-request'&&req.method==='POST'){
  if(role!=='employee')fail(403,'Only employees can apply for leave.');
  const leaveType=String(b.leaveType||'').trim(),start=String(b.startDate||''),end=String(b.endDate||''),reason=String(b.reason||'').trim();
  if(!['Casual Leave','Sick Leave','Earned Leave','Unpaid Leave','Other'].includes(leaveType))fail(422,'Choose a valid leave type.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start||start<new Date().toISOString().slice(0,10))fail(422,'Choose valid future leave dates.');
  if(!reason||reason.length>2000)fail(422,'Enter a reason under 2,000 characters.');
  const [empRows]=await conn.execute("SELECT manager_id,date_of_joining FROM employees WHERE id=? AND role='employee' AND is_active=1",[uid]);
  const managerId=Number(empRows[0]?.manager_id||0); if(!managerId)fail(422,'Your manager has not been configured yet. Please ask your administrator to assign your manager before applying for leave.');
  const [policyRows]=await conn.execute('SELECT annual_days,prorate_by_joining_date FROM leave_policies WHERE leave_type=? AND is_active=1 LIMIT 1',[leaveType]);
  const policy=policyRows[0];
  if(policy&&policy.annual_days!==null){const year=Number(start.slice(0,4));let entitlement=Number(policy.annual_days);const joining=empRows[0]?.date_of_joining?(empRows[0].date_of_joining instanceof Date?empRows[0].date_of_joining.toISOString().slice(0,10):String(empRows[0].date_of_joining).slice(0,10)):null;if(Number(policy.prorate_by_joining_date)===1&&joining){const joinYear=Number(joining.slice(0,4));if(joinYear>year)entitlement=0;else if(joinYear===year){const joinDay=new Date(`${joining}T00:00:00Z`),yearStart=new Date(`${year}-01-01T00:00:00Z`),yearEnd=new Date(`${year+1}-01-01T00:00:00Z`);const employedDays=Math.max(0,Math.round((yearEnd-Math.max(joinDay,yearStart))/86400000));entitlement=Math.round(entitlement*employedDays/Math.round((yearEnd-yearStart)/86400000)*100)/100;}}const requestedDays=Math.round((new Date(`${end}T00:00:00Z`)-new Date(`${start}T00:00:00Z`))/86400000)+1;const [usedRows]=await conn.execute("SELECT start_date,end_date FROM leave_requests WHERE employee_id=? AND leave_type=? AND YEAR(start_date)=? AND status IN ('Pending','Approved')",[uid,leaveType,year]);const asDateKey=value=>value instanceof Date?value.toISOString().slice(0,10):String(value).slice(0,10);const usedDays=usedRows.reduce((total,item)=>total+Math.max(1,Math.round((new Date(asDateKey(item.end_date)+'T00:00:00Z')-new Date(asDateKey(item.start_date)+'T00:00:00Z'))/86400000)+1),0);if(usedDays+requestedDays>entitlement)fail(422,`This request exceeds your prorated ${leaveType} entitlement (${Math.max(0,Math.round((entitlement-usedDays)*100)/100)} day(s) remaining for ${year}).`);}
  const [result]=await conn.execute('INSERT INTO leave_requests(employee_id,manager_id,leave_type,start_date,end_date,reason) VALUES(?,?,?,?,?,?)',[uid,managerId,leaveType,start,end,reason]);
  await audit(u,'leave.request.create','leave_request',result.insertId,{managerId,leaveType,startDate:start,endDate:end});
  await notifyEmployee(conn,managerId,null,'leave.requested',`${u.full_name} submitted a ${leaveType} request (${start} to ${end}).`);
  return json(res,201,{ok:true,id:result.insertId});
 }
 if(a==='review-leave-request'&&req.method==='POST'){
  if(role!=='employee'&&role!=='admin')fail(403,'Manager access required.');
  const id=Number(b.id),decision=String(b.decision||''),note=String(b.note||'').trim().slice(0,2000);
  if(!Number.isSafeInteger(id)||id<1||!['Approved','Rejected'].includes(decision))fail(422,'Choose a valid leave decision.');
  const [rows]=await conn.execute('SELECT * FROM leave_requests WHERE id=?',[id]); const leave=rows[0]; if(!leave)fail(404,'Leave request not found.');
  if(role==='employee'&&Number(leave.manager_id)!==uid)fail(403,'Only the assigned manager can review this leave request.');
  if(leave.status!=='Pending')fail(409,'This leave request has already been reviewed.');
  await conn.execute('UPDATE leave_requests SET status=?,remarks=?,reviewed_by=?,reviewed_at=NOW() WHERE id=?',[decision,note||null,uid,id]);
  await notifyEmployee(conn,leave.employee_id,null,'leave.updated',`Your leave request for ${leave.start_date} to ${leave.end_date} was ${decision.toLowerCase()}. ${note}`);
  await audit(u,'leave.request.review','leave_request',id,{decision}); return json(res,200,{ok:true});
 }
 if(a==='create-exit-request'&&req.method==='POST'){
  if(role!=='employee')fail(403,'Only employees can submit an exit request.');
  const reason=String(b.reason||'').trim();if(!reason||reason.length>2000)fail(422,'Enter a reason under 2,000 characters.');
  const [empRows]=await conn.execute("SELECT id,manager_id FROM employees WHERE id=? AND role='employee' AND is_active=1",[uid]);const managerId=Number(empRows[0]?.manager_id||0);if(!managerId)fail(422,'Your reporting manager is not configured. Please contact an administrator.');
  const [existing]=await conn.execute("SELECT id FROM employee_exit_requests WHERE employee_id=? AND status IN ('Pending','Approved','Cancellation Pending') LIMIT 1",[uid]);if(existing.length)fail(409,'You already have an active resignation request.');
  const requested=String(b.lastWorkingDay||'');if(requested){const d=new Date(`${requested}T00:00:00Z`),min=new Date();min.setUTCHours(0,0,0,0);min.setUTCDate(min.getUTCDate()+60);if(!/^\d{4}-\d{2}-\d{2}$/.test(requested)||Number.isNaN(d.getTime())||d<min)fail(422,'The proposed last working day must be at least 60 days from today.');}
  const [result]=await conn.execute("INSERT INTO employee_exit_requests(employee_id,manager_id,reason,requested_last_working_day) VALUES(?,?,?,COALESCE(?,DATE_ADD(CURDATE(),INTERVAL 60 DAY)))",[uid,managerId,reason,requested||null]);
  await notifyEmployee(conn,managerId,null,'employee.exit.requested',`${u.full_name} submitted a resignation request. Please review the proposed last working day.`);await audit(u,'employee.exit.request','employee_exit_request',result.insertId,{managerId});return json(res,201,{ok:true,id:result.insertId});
 }
 if(a==='exit-requests'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const [rows]=role==='admin'?await conn.execute('SELECT x.*,e.full_name employee_name,e.email employee_email,m.full_name manager_name FROM employee_exit_requests x JOIN employees e ON e.id=x.employee_id JOIN employees m ON m.id=x.manager_id ORDER BY x.created_at DESC LIMIT 300'):await conn.execute('SELECT x.*,e.full_name employee_name,m.full_name manager_name FROM employee_exit_requests x JOIN employees e ON e.id=x.employee_id JOIN employees m ON m.id=x.manager_id WHERE x.employee_id=? OR x.manager_id=? ORDER BY x.created_at DESC LIMIT 200',[uid,uid]);
  return json(res,200,{ok:true,requests:rows});
 }
 if(a==='review-exit-request'&&req.method==='POST'){
  if(role!=='employee'&&role!=='admin')fail(403,'Manager access required.');const id=Number(b.id),decision=String(b.decision||''),note=String(b.note||'').trim().slice(0,2000),lastDay=String(b.lastWorkingDay||'');if(!Number.isSafeInteger(id)||id<1||!['Approved','Rejected'].includes(decision))fail(422,'Choose a valid decision.');
  const [rows]=await conn.execute('SELECT * FROM employee_exit_requests WHERE id=?',[id]);const x=rows[0];if(!x)fail(404,'Exit request not found.');if(role==='employee'&&Number(x.manager_id)!==uid)fail(403,'Only the reporting manager can review this request.');if(x.status!=='Pending')fail(409,'This exit request has already been reviewed.');
  let approvedDay=null;if(decision==='Approved'){approvedDay=lastDay||dateKeyDb(x.requested_last_working_day);if(!/^\d{4}-\d{2}-\d{2}$/.test(approvedDay)||approvedDay<String(new Date().toISOString().slice(0,10)))fail(422,'Choose a valid last working day that is not in the past.');}
  await conn.execute('UPDATE employee_exit_requests SET status=?,approved_last_working_day=?,manager_note=?,reviewed_by=?,reviewed_at=NOW() WHERE id=?',[decision,approvedDay,note||null,uid,id]);
  await notifyEmployee(conn,x.employee_id,null,'employee.exit.reviewed',decision==='Approved'?`Your resignation is approved. Your confirmed last working day is ${approvedDay}.`:`Your resignation request was not approved. ${note}`);await audit(u,'employee.exit.review','employee_exit_request',id,{decision,approvedDay});return json(res,200,{ok:true});
 }
 if(a==='withdraw-exit-request'&&req.method==='POST'){
  if(role!=='employee')fail(403,'Only the employee who submitted the resignation can withdraw it.');
  const id=Number(b.id);if(!Number.isSafeInteger(id)||id<1)fail(422,'Choose a valid resignation request.');
  const [rows]=await conn.execute("SELECT * FROM employee_exit_requests WHERE id=? AND employee_id=? AND status='Pending'",[id,uid]);const x=rows[0];if(!x)fail(409,'Only a pending resignation request can be withdrawn.');
  const [result]=await conn.execute("UPDATE employee_exit_requests SET status='Cancelled' WHERE id=? AND employee_id=? AND status='Pending'",[id,uid]);if(!result.affectedRows)fail(409,'This resignation request has already changed. Refresh and try again.');
  await notifyEmployee(conn,x.manager_id,null,'employee.exit.withdrawn',`${u.full_name} withdrew their pending resignation request.`);await audit(u,'employee.exit.withdraw','employee_exit_request',id);return json(res,200,{ok:true});
 }
 if(a==='request-exit-cancellation'&&req.method==='POST'){
  if(role!=='employee')fail(403,'Only employees can request cancellation.');const id=Number(b.id),reason=String(b.reason||'').trim();if(!Number.isSafeInteger(id)||id<1||!reason||reason.length>2000)fail(422,'Enter a cancellation reason.');const [rows]=await conn.execute("SELECT * FROM employee_exit_requests WHERE id=? AND employee_id=?",[id,uid]);const x=rows[0];if(!x)fail(404,'Exit request not found.');if(x.status!=='Approved')fail(409,'Only an approved resignation can be cancelled.');if(x.approved_last_working_day&&dateKeyDb(x.approved_last_working_day)<new Date().toISOString().slice(0,10))fail(409,'The last working day has arrived; contact your administrator.');await conn.execute("UPDATE employee_exit_requests SET status='Cancellation Pending',cancellation_reason=?,cancellation_requested_at=NOW() WHERE id=?",[reason,id]);await notifyEmployee(conn,x.manager_id,null,'employee.exit.cancellation_requested',`${u.full_name} requested to cancel an approved resignation. Please review.`);return json(res,200,{ok:true});
 }
 if(a==='review-exit-cancellation'&&req.method==='POST'){
  if(role!=='employee'&&role!=='admin')fail(403,'Manager access required.');const id=Number(b.id),decision=String(b.decision||''),note=String(b.note||'').trim().slice(0,2000);if(!Number.isSafeInteger(id)||id<1||!['Approved','Rejected'].includes(decision))fail(422,'Choose a valid cancellation decision.');const [rows]=await conn.execute("SELECT * FROM employee_exit_requests WHERE id=? AND status='Cancellation Pending'",[id]);const x=rows[0];if(!x)fail(404,'Pending cancellation request not found.');if(role==='employee'&&Number(x.manager_id)!==uid)fail(403,'Only the reporting manager can review this cancellation.');const status=decision==='Approved'?'Cancelled':'Approved';await conn.execute('UPDATE employee_exit_requests SET status=?,manager_note=?,cancellation_reviewed_by=?,cancellation_reviewed_at=NOW() WHERE id=?',[status,note||null,uid,id]);await notifyEmployee(conn,x.employee_id,null,'employee.exit.cancellation_reviewed',decision==='Approved'?'Your resignation cancellation was approved. Your employment remains active.':`Your resignation cancellation was not approved. ${note}`);return json(res,200,{ok:true});
 }
 if(a==='reassign-application'&&req.method==='POST'){
  if(!isStaff)fail(403,'Staff access required.');const id=Number(b.id),target=Number(b.employeeId),note=String(b.note||'').trim().slice(0,500);if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(target)||target<1)fail(422,'Choose an application and an active employee.');const [apps]=await conn.execute('SELECT * FROM applications WHERE id=?',[id]);const app=apps[0];if(!app)fail(404,'Application not found.');const [emp]=await conn.execute("SELECT id,full_name,manager_id FROM employees WHERE id=? AND is_active=1",[target]);if(!emp.length)fail(422,'Select an active employee.');if(role==='employee'){const [owner]=await conn.execute('SELECT manager_id FROM employees WHERE id=?',[app.assigned_employee_id]);if(Number(owner[0]?.manager_id)!==uid&&Number(app.assigned_employee_id)!==uid)fail(403,'You can only redistribute applications within your reporting team.');if(Number(emp[0].manager_id)!==uid&&target!==uid)fail(403,'Choose an employee who reports to you.');}
  await conn.beginTransaction();try{await conn.execute('UPDATE applications SET assigned_employee_id=? WHERE id=?',[target,id]);await conn.execute("INSERT INTO application_assignment_history(application_id,previous_employee_id,new_employee_id,changed_by,changed_by_type,reason) VALUES(?,?,?,?,?,?)",[id,app.assigned_employee_id||null,target,uid,role,note||'Manager reassignment']);await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,?,?,'assigned',?,?,?,'internal')",[id,uid,role,app.assigned_employee_id?String(app.assigned_employee_id):null,String(target),note||'Application reassigned']);await conn.commit();}catch(e){await conn.rollback();throw e;}await notifyEmployee(conn,target,id,'application.assigned',`Application ${app.reference_number||id} has been assigned to you.`);await notifyCustomer(conn,app.customer_id,id,'application.assigned',`Your application ${app.reference_number||id} continues with an updated advisor.`);return json(res,200,{ok:true});
 }
 if(a==='assignment-history'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');const id=Number(q.get('id'));if(!Number.isSafeInteger(id)||id<1)fail(422,'Choose an application.');const [rows]=await conn.execute('SELECT h.*,p.full_name previous_employee_name,n.full_name new_employee_name FROM application_assignment_history h LEFT JOIN employees p ON p.id=h.previous_employee_id LEFT JOIN employees n ON n.id=h.new_employee_id WHERE h.application_id=? ORDER BY h.created_at DESC',[id]);return json(res,200,{ok:true,history:rows});
 }
 if(a==='employees'&&req.method==='GET'){if(!isAdmin)fail(403,'Administrator access required.');const [rows]=await conn.execute("SELECT id,full_name,email,phone,role,is_active,team_name,job_title,manager_id,employee_code,employment_type,date_of_joining,esic_number,uan_number,created_at FROM employees WHERE role='employee' ORDER BY full_name");return json(res,200,{ok:true,employees:rows});}
 if(a==='create-employee'&&req.method==='POST'){if(!isAdmin)fail(403,'Administrator access required.');const name=String(b.name||'').trim(),email=String(b.email||'').trim().toLowerCase(),phone=String(b.phone||'').replace(/\D/g,''),password=String(b.password||''),team=String(b.teamName||'Operations').trim().slice(0,100)||'Operations',jobTitle=String(b.jobTitle||'Employee').trim().slice(0,100)||'Employee',managerId=Number(b.managerId||0)||null,employeeCode=String(b.employeeCode||'').trim().slice(0,40)||null,employmentType=String(b.employmentType||'Full-time').trim().slice(0,40)||'Full-time',dateOfJoining=String(b.dateOfJoining||'').trim()||null,esicNumber=String(b.esicNumber||'').trim().slice(0,40)||null,uanNumber=String(b.uanNumber||'').trim().slice(0,40)||null;if(name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone.length<10||phone.length>15||password.length<10)fail(422,'Enter a valid name, email, phone and temporary password (10+ characters).');if(managerId){const [m]=await conn.execute("SELECT id FROM employees WHERE id=? AND role='employee' AND is_active=1",[managerId]);if(!m[0])fail(422,'Select an active employee as manager.');}try{const [r]=await conn.execute("INSERT INTO employees(full_name,email,phone,password_hash,role,is_active,must_change_password,team_name,job_title,manager_id,employee_code,employment_type,date_of_joining,esic_number,uan_number) VALUES(?,?,?,?, 'employee',1,1,?,?,?,?,?,?,?,?)",[name,email,phone,await passwordHash(password),team,jobTitle,managerId,employeeCode,employmentType,dateOfJoining,esicNumber,uanNumber]);await audit(u,'employee.create','employee',r.insertId,{team,jobTitle,managerId});return json(res,201,{ok:true,id:r.insertId});}catch(e){if(e.code==='ER_DUP_ENTRY')fail(409,'An employee already exists with that email or phone.');throw e;}}
 if(a==='update-employee-organization'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Administrator access required.');
  const id=Number(b.employeeId),team=String(b.teamName||'').trim().slice(0,100),jobTitle=String(b.jobTitle||'').trim().slice(0,100),managerId=Number(b.managerId||0)||null;
  if(!Number.isSafeInteger(id)||id<1||!team||!jobTitle)fail(422,'Enter a team name and job title.');
  if(id===managerId)fail(422,'An employee cannot report to themselves.');
  const [target]=await conn.execute("SELECT id FROM employees WHERE id=? AND role='employee'",[id]);if(!target[0])fail(404,'Employee not found.');
  if(managerId){const [manager]=await conn.execute("SELECT id FROM employees WHERE id=? AND role='employee' AND is_active=1",[managerId]);if(!manager[0])fail(422,'Select an active employee as manager.');}
  await conn.execute('UPDATE employees SET team_name=?,job_title=?,manager_id=? WHERE id=?',[team,jobTitle,managerId,id]);
  await audit(u,'employee.organization.update','employee',id,{team,jobTitle,managerId});return json(res,200,{ok:true});
 }
 if(a==='update-employee-employment'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Administrator access required.');
  const id=Number(b.employeeId),employeeCode=String(b.employeeCode||'').trim().slice(0,40)||null,employmentType=String(b.employmentType||'Full-time').trim().slice(0,40)||'Full-time',dateOfJoining=String(b.dateOfJoining||'').trim()||null,esicNumber=String(b.esicNumber||'').trim().slice(0,40)||null,uanNumber=String(b.uanNumber||'').trim().slice(0,40)||null;
  if(!Number.isSafeInteger(id)||id<1)fail(422,'Select a valid employee.');if(dateOfJoining&&!/^\d{4}-\d{2}-\d{2}$/.test(dateOfJoining))fail(422,'Enter a valid joining date.');
  const [r]=await conn.execute("UPDATE employees SET employee_code=?,employment_type=?,date_of_joining=?,esic_number=?,uan_number=? WHERE id=? AND role='employee'",[employeeCode,employmentType,dateOfJoining,esicNumber,uanNumber,id]);if(!r.affectedRows)fail(404,'Employee not found.');await audit(u,'employee.employment.update','employee',id,{employmentType,dateOfJoining});return json(res,200,{ok:true});
 }
 if(a==='set-employee-status'&&req.method==='POST'){if(!isAdmin)fail(403,'Administrator access required.');const id=Number(b.employeeId),active=Number(b.active)?1:0;if(id===uid)fail(422,'You cannot deactivate your own administrator account.');const [r]=await conn.execute("UPDATE employees SET is_active=? WHERE id=? AND role='employee'",[active,id]);if(!r.affectedRows)fail(404,'Employee not found.');await audit(u,active?'employee.activate':'employee.deactivate','employee',id);return json(res,200,{ok:true});}
 if(a==='notifications'&&req.method==='GET'){let rows=[];try{const [r]=await conn.execute('SELECT id,application_id,query_id,event_key,status,detail,is_read,created_at FROM notifications WHERE user_type=? AND user_id=? AND is_read=0 ORDER BY created_at DESC LIMIT 100',[role,uid]);rows=r;}catch(error){if(!['ER_BAD_FIELD_ERROR','ER_NO_SUCH_TABLE'].includes(error.code))throw error;}if(role==='employee'){const [extra]=await conn.execute("SELECT -id id,application_id,query_id,event_key,'Sent' status,detail,is_read,created_at FROM employee_notifications WHERE employee_id=? AND is_read=0 ORDER BY created_at DESC LIMIT 100",[uid]);rows=[...extra,...rows].sort((x,y)=>new Date(y.created_at)-new Date(x.created_at)).slice(0,100);}return json(res,200,{ok:true,notifications:rows});}
 if(a==='mark-notification-read'&&req.method==='POST'){const id=Number(b.id);if(!Number.isSafeInteger(id)||id===0)fail(422,'Invalid notification.');if(role==='employee'&&id<0){const [r]=await conn.execute('UPDATE employee_notifications SET is_read=1 WHERE id=? AND employee_id=? AND is_read=0',[-id,uid]);return json(res,200,{ok:true,updated:r.affectedRows});}if(id<1)fail(422,'Invalid notification.');const [r]=await conn.execute('UPDATE notifications SET is_read=1 WHERE id=? AND user_type=? AND user_id=? AND is_read=0',[id,role,uid]);return json(res,200,{ok:true,updated:r.affectedRows});}
 if(a==='payslip-download'&&req.method==='GET'){
  if(role!=='employee')fail(403,'Payslips are available to employees.');const range=String(q.get('range')||'current'),format=String(q.get('format')||'pdf'),month=String(q.get('month')||''),from=String(q.get('from')||''),to=String(q.get('to')||'');let where='p.employee_id=?',params=[uid];
  if(range==='all'){/* export every payroll record belonging to the signed-in employee */}else if(range==='latest'){where+=' AND p.period_start=(SELECT MAX(latest_period.period_start) FROM employee_payouts latest_period WHERE latest_period.employee_id=p.employee_id)';params.push(uid);}else if(range==='last3'){where+=" AND p.period_start>=DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 2 MONTH) AND p.period_start<DATE_ADD(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 1 MONTH)";}else if(range==='current'){const selected=/^\d{4}-\d{2}$/.test(month)?month:new Date().toISOString().slice(0,7);where+=" AND DATE_FORMAT(p.period_start,'%Y-%m')=?";params.push(selected);}else if(range==='last6'){where+=" AND p.period_start>=DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 5 MONTH) AND p.period_start<DATE_ADD(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 1 MONTH)";}else if(range==='year'){where+=" AND YEAR(p.period_start)=YEAR(CURDATE())";}else if(range==='custom'){if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)fail(422,'Choose a valid custom date range.');where+=' AND p.period_start BETWEEN ? AND ?';params.push(from,to);}else fail(422,'Choose a valid payslip range.');
  const [rows]=await conn.execute(`SELECT p.period_label,p.payment_date,p.gross_amount,p.deductions,p.net_amount,p.status,p.reference,p.period_start,(SELECT COALESCE(SUM(y.gross_amount),0) FROM employee_payouts y WHERE y.employee_id=p.employee_id AND y.period_start BETWEEN STR_TO_DATE(CONCAT(YEAR(DATE_SUB(p.period_start,INTERVAL 3 MONTH)),'-04-01'),'%Y-%m-%d') AND p.period_start) AS gross_ytd,(SELECT COALESCE(SUM(y.deductions),0) FROM employee_payouts y WHERE y.employee_id=p.employee_id AND y.period_start BETWEEN STR_TO_DATE(CONCAT(YEAR(DATE_SUB(p.period_start,INTERVAL 3 MONTH)),'-04-01'),'%Y-%m-%d') AND p.period_start) AS deductions_ytd FROM employee_payouts p WHERE ${where} ORDER BY p.period_start DESC`,params);if(!rows.length)fail(404,'No payroll records were found for the selected period.');const [[employee]]=await conn.execute('SELECT full_name,employee_code,job_title,team_name,date_of_joining,uan_number FROM employees WHERE id=?',[uid]);const entries=rows.map(r=>({name:`Payslip-${dateKeyDb(r.period_start).slice(0,7)}.pdf`,data:makePayslipPdf(employee,r)}));
  if(format==='xlsx'){const file=makePayoutXlsx(rows,employee),filename=`Payslips-${range}-${new Date().toISOString().slice(0,10)}.xlsx`;res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':`attachment; filename="${filename}"`,'Content-Length':file.length,'Cache-Control':'no-store'});return res.end(file);}
  if(format==='doc'){const file=makePayoutDoc(rows,employee),filename=`Payslips-${range}-${new Date().toISOString().slice(0,10)}.doc`;res.writeHead(200,{'Content-Type':'application/msword; charset=utf-8','Content-Disposition':`attachment; filename="${filename}"`,'Content-Length':file.length,'Cache-Control':'no-store'});return res.end(file);}
  if(format==='zip'||(format==='pdf'&&rows.length>1)){const zip=makeZip(entries);const filename=`Payslips-${range}-${new Date().toISOString().slice(0,10)}.zip`;res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':`attachment; filename="${filename}"`,'Content-Length':zip.length,'Cache-Control':'no-store'});return res.end(zip);}const pdf=entries[0].data;res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${entries[0].name}"`,'Content-Length':pdf.length,'Cache-Control':'no-store'});return res.end(pdf);
 }
 if(a==='employee-compensation'&&req.method==='GET'){
  if(role!=='employee')fail(403,'Employee access required.');const [[compensation]]=await conn.execute('SELECT annual_ctc,monthly_ctc,effective_from,change_reason FROM employee_compensation_history WHERE employee_id=? ORDER BY effective_from DESC,id DESC LIMIT 1',[uid]);return json(res,200,{ok:true,compensation:compensation||null});
 }
 if(a==='save-employee-compensation'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can update employee compensation.');const eid=Number(b.employeeId),annual=Number(b.annualCtc),monthly=Number(b.monthlyCtc),effective=String(b.effectiveFrom||'');if(!Number.isSafeInteger(eid)||eid<1||!Number.isFinite(annual)||annual<=0||!Number.isFinite(monthly)||monthly<=0||!/^\d{4}-\d{2}-\d{2}$/.test(effective))fail(422,'Enter valid employee CTC and effective date.');const [emp]=await conn.execute("SELECT id,full_name,email,is_active FROM employees WHERE id=? AND role='employee' AND email NOT LIKE 'former-%@inactive.invalid'",[eid]);if(!emp[0])fail(422,'Select an employee with a retained contact email.');await conn.execute('INSERT INTO employee_compensation_history(employee_id,annual_ctc,monthly_ctc,effective_from,change_reason,created_by) VALUES(?,?,?,?,?,?)',[eid,annual,monthly,effective,String(b.changeReason||'').trim().slice(0,200)||null,uid]);await audit(u,'employee.compensation.update','employee',eid,{effectiveFrom:effective});return json(res,201,{ok:true});
 }
 if(a==='payouts'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');let payouts,employees=[];
  if(isAdmin){[payouts]=await conn.execute('SELECT p.*,e.full_name employee_name,e.employee_code FROM employee_payouts p JOIN employees e ON e.id=p.employee_id ORDER BY p.period_start DESC,p.created_at DESC LIMIT 500');[employees]=await conn.execute("SELECT id,full_name,employee_code FROM employees WHERE role='employee' AND is_active=1 ORDER BY full_name");}
  else [payouts]=await conn.execute('SELECT p.*,e.full_name employee_name,e.employee_code FROM employee_payouts p JOIN employees e ON e.id=p.employee_id WHERE p.employee_id=? ORDER BY p.period_start DESC,p.created_at DESC LIMIT 200',[uid]);
  payouts=payouts.map(p=>({...p,period_label:p.period_label||new Date(p.period_start).toLocaleDateString('en-IN',{month:'long',year:'numeric'}),gross_amount:Number(p.gross_amount||0),deductions:Number(p.deductions||0),net_amount:Number(p.net_amount||0)}));return json(res,200,{ok:true,payouts,employees});
 }
 if(a==='create-payout'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can record payouts.');const eid=Number(b.employeeId),period=String(b.periodLabel||'').trim(),gross=Number(b.grossAmount),ded=Number(b.deductions||0),status=String(b.status||'Pending'),payDate=String(b.paymentDate||'').trim()||null,ref=String(b.reference||'').trim().slice(0,100)||null;
  if(!Number.isSafeInteger(eid)||eid<1||!period||!Number.isFinite(gross)||gross<0||!Number.isFinite(ded)||ded<0||ded>gross||!['Paid','Pending','On Hold'].includes(status))fail(422,'Enter valid payout details.');const [emp]=await conn.execute("SELECT id,full_name,email,is_active FROM employees WHERE id=? AND role='employee' AND email NOT LIKE 'former-%@inactive.invalid'",[eid]);if(!emp[0])fail(422,'Select an employee with a retained contact email.');const parsed=new Date(period+' 1');const periodStart=Number.isNaN(parsed.getTime())?new Date().toISOString().slice(0,7)+'-01':parsed.toISOString().slice(0,7)+'-01';try{const [r]=await conn.execute('INSERT INTO employee_payouts(employee_id,period_label,period_start,payment_date,gross_amount,deductions,net_amount,status,reference,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)',[eid,period,periodStart,payDate,gross,ded,gross-ded,status,ref,uid]);await audit(u,'employee.payout.create','employee_payout',r.insertId);return json(res,201,{ok:true});}catch(e){if(e.code==='ER_DUP_ENTRY')fail(409,'A payout record already exists for this employee and pay period.');throw e;}
 }
 if(a==='performance'&&req.method==='GET'){
  if(!isStaff)fail(403,'Staff access required.');
  const from=String(q.get('from')||''),to=String(q.get('to')||''),period=q.get('period')==='month'?'month':'week';
  const dateRx=/^\d{4}-\d{2}-\d{2}$/;if((from&&!dateRx.test(from))||(to&&!dateRx.test(to))||(from&&to&&from>to))fail(422,'Choose a valid date range.');
  const dateWhere=[],dateParams=[];if(from){dateWhere.push('h.created_at>=?');dateParams.push(from+' 00:00:00');}if(to){dateWhere.push('h.created_at<DATE_ADD(?,INTERVAL 1 DAY)');dateParams.push(to+' 00:00:00');}if(!from&&!to){dateWhere.push(`h.created_at>=DATE_SUB(NOW(),INTERVAL 12 ${period==='month'?'MONTH':'WEEK'})`);}
  const dates=dateWhere.length?' AND '+dateWhere.join(' AND '):'';
  const bucketExpr=period==='month'?"DATE_FORMAT(h.created_at,'%Y-%m')":"DATE_FORMAT(DATE_SUB(DATE(h.created_at),INTERVAL WEEKDAY(h.created_at) DAY),'%Y-%m-%d')";
  const assignedFilter=role==='employee'?' AND h.new_value=CAST(? AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci':'';const assignedParams=[...dateParams,...(role==='employee'?[String(uid)]:[])];
  const [assigned]=await conn.execute(`SELECT ${bucketExpr} bucket,COUNT(DISTINCT h.application_id) total FROM application_history h WHERE h.event_type='assigned'${dates}${assignedFilter} GROUP BY bucket ORDER BY bucket`,assignedParams);
  const processedFilter=role==='employee'?" AND h.actor_user_id=? AND h.actor_user_type='employee'":'';const processedParams=[...dateParams,...(role==='employee'?[uid]:[])];
  const [processed]=await conn.execute(`SELECT ${bucketExpr} bucket,COUNT(DISTINCT h.application_id) total FROM application_history h WHERE h.event_type='status_changed' AND h.new_value NOT IN ('Assigned','Submitted')${dates}${processedFilter} GROUP BY bucket ORDER BY bucket`,processedParams);
  const [[assignedTotal]]=await conn.execute(`SELECT COUNT(DISTINCT h.application_id) n FROM application_history h WHERE h.event_type='assigned'${dates}${assignedFilter}`,assignedParams);
  const [[processedTotal]]=await conn.execute(`SELECT COUNT(DISTINCT h.application_id) n FROM application_history h WHERE h.event_type='status_changed' AND h.new_value NOT IN ('Assigned','Submitted')${dates}${processedFilter}`,processedParams);
  return json(res,200,{ok:true,period,from,to,assigned:assigned.map(x=>({bucket:x.bucket,total:Number(x.total||0)})),processed:processed.map(x=>({bucket:x.bucket,total:Number(x.total||0)})),metrics:{assigned:Number(assignedTotal.n||0),processed:Number(processedTotal.n||0)}});
 }
 if(a==='dashboard'&&req.method==='GET'){
  if(role==='customer'){const [[m]]=await conn.execute("SELECT COUNT(*) applications,SUM(status NOT IN ('Approved','Rejected','Withdrawn','Closed')) active,SUM(status='Closed') closed FROM applications WHERE customer_id=?",[uid]);const [[oq]]=await conn.execute("SELECT COUNT(*) n FROM queries WHERE customer_id=? AND status<>'Closed'",[uid]);const [[dp]]=await conn.execute("SELECT COUNT(*) n FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE a.customer_id=? AND r.status IN ('Requested','Rejected')",[uid]);const [recent]=await conn.execute("SELECT id,reference_number,application_type,product_name,status,submitted_at FROM applications WHERE customer_id=? ORDER BY submitted_at DESC LIMIT 3",[uid]);return json(res,200,{ok:true,metrics:{applications:Number(m.applications||0),active:Number(m.active||0),closed:Number(m.closed||0),openQueries:Number(oq.n||0),documentsPending:Number(dp.n||0)},recent});}
  if(role==='employee'){const [[m]]=await conn.execute("SELECT COUNT(*) assigned,SUM(status IN ('Submitted','Assigned','Under Review','Verification')) review FROM applications WHERE assigned_employee_id=?",[uid]);const [[d]]=await conn.execute("SELECT COUNT(*) n FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE a.assigned_employee_id=? AND r.status IN ('Requested','Uploaded')",[uid]);return json(res,200,{ok:true,metrics:{assigned:Number(m.assigned||0),review:Number(m.review||0),documentsPending:Number(d.n||0)}});}
  const from=String(q.get('from')||''),to=String(q.get('to')||'');const dateRx=/^\d{4}-\d{2}-\d{2}$/;if((from&&!dateRx.test(from))||(to&&!dateRx.test(to))||(from&&to&&from>to))fail(422,'Choose a valid date range.');let where='1=1',params=[];if(from){where+=' AND submitted_at>=?';params.push(from+' 00:00:00');}if(to){where+=' AND submitted_at<DATE_ADD(?, INTERVAL 1 DAY)';params.push(to+' 00:00:00');}if(!from&&!to){where+=' AND submitted_at>=DATE_SUB(NOW(),INTERVAL 30 DAY)';}
  const [[m]]=await conn.execute(`SELECT COUNT(*) total,SUM(status NOT IN ('Approved','Rejected','Withdrawn','Closed')) active,SUM(status='Approved') approved,SUM(status='Rejected') rejected FROM applications WHERE ${where}`,params);const [[d]]=await conn.execute("SELECT COUNT(*) n FROM document_requests WHERE status='Requested'");const [monthly]=await conn.query("SELECT DATE_FORMAT(submitted_at,'%Y-%m') month,COUNT(*) total FROM applications WHERE submitted_at>=DATE_SUB(CURDATE(),INTERVAL 12 MONTH) GROUP BY DATE_FORMAT(submitted_at,'%Y-%m') ORDER BY month");const [weekly]=await conn.query("SELECT DATE_FORMAT(DATE_SUB(DATE(submitted_at),INTERVAL WEEKDAY(submitted_at) DAY),'%Y-%m-%d') week_start,COUNT(*) total FROM applications WHERE submitted_at>=DATE_SUB(CURDATE(),INTERVAL 12 WEEK) GROUP BY week_start ORDER BY week_start");return json(res,200,{ok:true,from,to,monthly,weekly,metrics:{total:Number(m.total||0),active:Number(m.active||0),approved:Number(m.approved||0),rejected:Number(m.rejected||0),documents:Number(d.n||0)}});
 }
 if(a==='chat-session'&&req.method==='GET'){if(role!=='customer')fail(403,'Customer access required.');const [ss]=await conn.execute("SELECT * FROM chat_sessions WHERE customer_id=? AND status='Open' ORDER BY id DESC LIMIT 1",[uid]);if(!ss[0])return json(res,200,{ok:true,session:null,messages:[]});const [msgs]=await conn.execute('SELECT * FROM chat_messages WHERE session_id=? ORDER BY created_at',[ss[0].id]);return json(res,200,{ok:true,session:ss[0],messages:msgs});}
 if(a==='start-chat'&&req.method==='POST'){if(role!=='customer')fail(403,'Customer access required.');const [r]=await conn.execute("INSERT INTO chat_sessions(customer_id,status) VALUES(?,'Open')",[uid]);const firstName=String(u.full_name||'there').trim().split(/\s+/)[0];await conn.execute("INSERT INTO chat_messages(session_id,sender_type,message_text) VALUES(?,'sobhi',?)",[r.insertId,`Hi ${firstName}! I am Sobhi, your Sobhakrita assistant. I can help with your applications, documents, loan questions and support requests. What would you like help with today?`]);return json(res,201,{ok:true,session:{id:r.insertId,status:'Open'},messages:[]});}
 if(a==='chat-message'&&req.method==='POST'){if(role!=='customer')fail(403,'Customer access required.');const message=String(b.message||'').trim(),sid=Number(b.sessionId);if(!message)fail(422,'Enter a message.');if(message.length>1500)fail(422,'Please keep your message under 1,500 characters.');const [ss]=await conn.execute("SELECT id FROM chat_sessions WHERE id=? AND customer_id=? AND status='Open'",[sid,uid]);if(!ss[0])fail(404,'Open chat session not found.');const [prior]=await conn.execute('SELECT sender_type,message_text FROM chat_messages WHERE session_id=? ORDER BY created_at DESC,id DESC LIMIT 8',[sid]);await conn.execute('INSERT INTO chat_messages(session_id,sender_user_id,sender_type,message_text) VALUES(?,?,?,?)',[sid,uid,'customer',message]);const answer=await answerCustomerMessage(message,prior.reverse(),{customerId:uid,customerName:u.full_name,lookupApplication:async reference=>{const [rows]=await conn.execute('SELECT reference_number,application_type,product_name,status,submitted_at,updated_at FROM applications WHERE reference_number=? AND customer_id=? LIMIT 1',[reference,uid]);return rows[0]||null;},createSupportQuery:async request=>{let applicationId=null;if(request.applicationReference){const [owned]=await conn.execute('SELECT id FROM applications WHERE reference_number=? AND customer_id=? LIMIT 1',[request.applicationReference,uid]);applicationId=owned[0]?.id||null;}const [created]=await conn.execute('INSERT INTO queries(customer_id,application_id,subject,category) VALUES(?,?,?,?)',[uid,applicationId,String(request.subject||'Customer assistance requested').slice(0,180),String(request.category||'General').slice(0,60)]);const reference='SFSQ'+new Date().getFullYear()+String(created.insertId).padStart(6,'0');await conn.execute('UPDATE queries SET reference_number=? WHERE id=?',[reference,created.insertId]);await conn.execute('INSERT INTO query_messages(query_id,sender_user_id,sender_type,message_text) VALUES(?,?,?,?)',[created.insertId,uid,'customer',String(request.message||'Customer requested assistance via Sobhi.').slice(0,10000)]);await audit(u,'query.create','query',created.insertId,{source:'sobhi-chat'});await notifyCustomer(conn,uid,applicationId,'query.created',`We received your support request ${reference}. Our team will reply here.`,created.insertId);return {referenceNumber:reference};}});await conn.execute("INSERT INTO chat_messages(session_id,sender_type,message_text) VALUES(?,'sobhi',?)",[sid,answer]);return json(res,201,{ok:true,answer});}
 if(a==='close-chat'&&req.method==='POST'){if(role!=='customer')fail(403,'Customer access required.');await conn.execute("UPDATE chat_sessions SET status='Closed',closed_at=NOW() WHERE id=? AND customer_id=? AND status='Open'",[Number(b.sessionId),uid]);return json(res,200,{ok:true});}
 if(a==='account-reference-details'&&req.method==='GET'){
  if(!['customer','employee'].includes(role))fail(403,'Account reference details are not available for this account.');
  const [rows]=await conn.execute('SELECT encrypted_details FROM account_reference_details WHERE account_type=? AND account_id=? LIMIT 1',[role,uid]);
  let details={};if(rows[0]?.encrypted_details){try{details=decryptApplicationPii(rows[0].encrypted_details)||{};}catch(error){logger.warn('account.reference.decrypt_failed',{role,uid,error:error.message});fail(503,'Saved account details could not be read. Contact the administrator.');}}
  return json(res,200,{ok:true,details});
 }
 if(a==='save-account-reference-details'&&req.method==='POST'){
  if(!['customer','employee'].includes(role))fail(403,'Account reference details are not available for this account.');
  const section=String(b.section||'');if(!['kyc','bank'].includes(section))fail(422,'Choose a supported details section.');
  if(section==='bank'&&role!=='employee')fail(403,'Bank details are available in the employee payout area.');
  const [existing]=await conn.execute('SELECT encrypted_details FROM account_reference_details WHERE account_type=? AND account_id=? LIMIT 1',[role,uid]);
  let details={};if(existing[0]?.encrypted_details){try{details=decryptApplicationPii(existing[0].encrypted_details)||{};}catch{fail(503,'Saved account details could not be read. Contact the administrator.');}}
  const clean=(value,max)=>String(value||'').trim().slice(0,max)||'';
  if(section==='kyc'){const aadhaarNumber=clean(b.aadhaarNumber,12).replace(/\D/g,'');const panNumber=clean(b.panNumber,10).toUpperCase().replace(/[^A-Z0-9]/g,'');if(aadhaarNumber&&!/^\d{12}$/.test(aadhaarNumber))fail(422,'Enter a valid 12-digit Aadhaar number.');if(panNumber&&!/^[A-Z]{5}\d{4}[A-Z]$/.test(panNumber))fail(422,'Enter a valid PAN format (ABCDE1234F).');details={...details,aadhaarName:clean(b.aadhaarName,120),aadhaarNumber,panName:clean(b.panName,120),panNumber};}
  if(section==='bank')details={...details,accountHolder:clean(b.accountHolder,120),bankName:clean(b.bankName,120),accountNumber:clean(b.accountNumber,34),ifsc:clean(b.ifsc,20).toUpperCase(),branch:clean(b.branch,120)};
  const encrypted=encryptApplicationPii(details);
  await conn.execute('INSERT INTO account_reference_details(account_type,account_id,encrypted_details,updated_at) VALUES(?,?,?,NOW()) ON DUPLICATE KEY UPDATE encrypted_details=VALUES(encrypted_details),updated_at=NOW()',[role,uid,encrypted]);
  await audit(u,'account.reference_details_save','account_reference_details',uid,{section});
  return json(res,200,{ok:true,message:'Details saved for reference.'});
 }
 if(a==='profile'&&req.method==='GET'){const table=role==='customer'?'customers':'employees',cols=role==='customer'?'id,full_name,email,phone,created_at':'id,full_name,email,phone,role,created_at,team_name,job_title,employee_code,employment_type,date_of_joining,esic_number,uan_number,biography,date_of_birth,gender,address_line1,address_line2,city,district,mandal,state,postal_code,emergency_contact_name,emergency_contact_relationship,emergency_contact_phone';const [rows]=await conn.execute('SELECT '+cols+' FROM '+table+' WHERE id=?',[uid]);if(!rows[0])fail(404,'Account not found.');const avatar=avatarFor(role,uid);return json(res,200,{ok:true,profile:{...rows[0],photo:!!avatar,photo_version:avatar?avatar.version:0}});}
 if(a==='update-profile'&&req.method==='POST'){const table=role==='customer'?'customers':'employees',name=String(b.fullName||'').trim().slice(0,120),email=String(b.email||'').trim().toLowerCase().slice(0,190)||null,phone=String(b.phone||'').replace(/[^\d+]/g,'').slice(0,20);if(name.length<2)fail(422,'Enter your full name.');if(!/^\+?\d{10,15}$/.test(phone))fail(422,'Enter a valid mobile number.');if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))fail(422,'Enter a valid email address.');if(role!=='customer'&&!email)fail(422,'Enter your email address.');try{if(role==='customer'){await conn.execute('UPDATE customers SET full_name=?,email=?,phone=? WHERE id=?',[name,email,phone,uid]);}else{const values=[name,email,phone,String(b.biography||'').trim().slice(0,4000)||null,String(b.dateOfBirth||'').trim()||null,String(b.gender||'').trim().slice(0,40)||null,String(b.addressLine1||'').trim().slice(0,190)||null,String(b.addressLine2||'').trim().slice(0,190)||null,String(b.city||'').trim().slice(0,100)||null,String(b.district||'').trim().slice(0,100)||null,String(b.mandal||'').trim().slice(0,100)||null,String(b.state||'').trim().slice(0,100)||null,String(b.postalCode||'').trim().slice(0,20)||null,String(b.emergencyContactName||'').trim().slice(0,120)||null,String(b.emergencyContactRelationship||'').trim().slice(0,80)||null,String(b.emergencyContactPhone||'').replace(/[^\d+]/g,'').slice(0,20)||null,uid];if(values[4]&&!/^\d{4}-\d{2}-\d{2}$/.test(values[4]))fail(422,'Enter a valid date of birth.');if(values[15]&&!/^\+?\d{7,15}$/.test(values[15]))fail(422,'Enter a valid emergency contact number.');await conn.execute('UPDATE employees SET full_name=?,email=?,phone=?,biography=?,date_of_birth=?,gender=?,address_line1=?,address_line2=?,city=?,district=?,mandal=?,state=?,postal_code=?,emergency_contact_name=?,emergency_contact_relationship=?,emergency_contact_phone=? WHERE id=?',values);}}catch(e){if(e.code==='ER_DUP_ENTRY')fail(409,'That email or mobile number is already registered to another account.');throw e;}await audit(u,'account.profile_update',table,uid);return json(res,200,{ok:true,message:'Profile updated.'});}
 if(a==='pending-actions'&&req.method==='GET'){
  if(role==='customer'){
   const [rows]=await conn.execute("SELECT r.id request_id,r.document_name,r.instructions,r.due_at,r.status,r.review_note,a.id application_id,a.reference_number,a.application_type FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE a.customer_id=? AND r.status IN ('Requested','Rejected') ORDER BY COALESCE(r.due_at,r.created_at),r.created_at",[uid]);
   return json(res,200,{ok:true,actions:rows});
  }
  if(!isStaff)fail(403,'Staff access required.');
  const sql=role==='admin'?"SELECT r.id request_id,r.document_name,r.instructions,r.due_at,r.status,r.review_note,a.id application_id,a.reference_number,a.assigned_employee_id,c.full_name customer_name FROM document_requests r JOIN applications a ON a.id=r.application_id JOIN customers c ON c.id=a.customer_id WHERE r.status IN ('Requested','Uploaded','Rejected') ORDER BY r.created_at DESC":"SELECT r.id request_id,r.document_name,r.instructions,r.due_at,r.status,r.review_note,a.id application_id,a.reference_number,a.assigned_employee_id,c.full_name customer_name FROM document_requests r JOIN applications a ON a.id=r.application_id JOIN customers c ON c.id=a.customer_id WHERE a.assigned_employee_id=? AND r.status IN ('Requested','Uploaded','Rejected') ORDER BY r.created_at DESC";
  const [rows]=await conn.execute(sql,role==='admin'?[]:[uid]);return json(res,200,{ok:true,actions:rows});
 }
 if(a==='documents'&&req.method==='GET'){const [rows]=await conn.execute("SELECT r.id,r.id request_id,r.document_name,r.instructions,r.due_at,r.status,r.review_note,a.reference_number,a.application_type,d.id document_id,d.original_name,d.created_at uploaded_at,d.category,d.mime_type,d.size_bytes FROM document_requests r JOIN applications a ON a.id=r.application_id LEFT JOIN documents d ON d.id=(SELECT MAX(d2.id) FROM documents d2 WHERE d2.request_id=r.id) WHERE a.customer_id=? UNION ALL SELECT NULL id,NULL request_id,COALESCE(d.category,'Other') document_name,NULL instructions,d.created_at due_at,'Uploaded' status,NULL review_note,NULL reference_number,NULL application_type,d.id document_id,d.original_name,d.created_at uploaded_at,d.category,d.mime_type,d.size_bytes FROM documents d WHERE d.customer_id=? AND d.request_id IS NULL ORDER BY uploaded_at DESC",[uid,uid]);return json(res,200,{ok:true,documents:rows});}
 if(a==='customers'&&req.method==='GET'){
  if(!isStaff)fail(403,'Only staff can view the customer directory.');
  const [customers]=await conn.execute("SELECT id,full_name,phone,email FROM customers WHERE is_active=1 ORDER BY full_name LIMIT 1000");
  return json(res,200,{ok:true,customers});
 }
 if(a==='lenders'&&req.method==='GET'){
  if(!isStaff)fail(403,'Lender details are restricted to staff.');
  const [lenders]=await conn.execute("SELECT id,name FROM lenders WHERE is_active=1 ORDER BY name");
  return json(res,200,{ok:true,lenders});
 }
 if(a==='lender-management'&&req.method==='GET'){
  if(!isAdmin)fail(403,'Only administrators can manage lenders.');
  try{
   const [lenders]=await conn.execute('SELECT id,name,dsa_code,is_active,created_at,updated_at FROM lenders ORDER BY name');
   return json(res,200,{ok:true,lenders});
  }catch(error){
   if(error.code==='ER_BAD_FIELD_ERROR')fail(409,'The DSA code database migration has not been applied yet.');
   throw error;
  }
 }
 if(a==='create-application'&&req.method==='POST'){
  const type=b.applicationType==='insurance'?'insurance':'loan';
  let customerId,customer;
  if(role==='customer'){customerId=uid;customer={id:uid,full_name:u.full_name,phone:u.phone,email:u.email};}
  else if(b.customerId){customerId=Number(b.customerId);if(!Number.isSafeInteger(customerId)||customerId<1)fail(422,'Select a valid customer.');const [customers]=await conn.execute('SELECT id,full_name,phone,email FROM customers WHERE id=? AND is_active=1',[customerId]);customer=customers[0];if(!customer)fail(422,'Select an active customer.');}
  else {customerId=null;customer={full_name:String(b.customerName||'').trim(),phone:String(b.customerPhone||'').trim(),email:String(b.customerEmail||'').trim()||null};if(role==='admin' || role==='employee'){if(customer.full_name.length<2||customer.full_name.length>120)fail(422,'Enter the customer name.');}else fail(422,'Customer account could not be identified.');}
  let product='',payload={},encryptedPayload=null,customerName=customer.full_name,customerPhone=customer.phone,customerEmail=customer.email||null;
  let lenderId=null,lenderName=null;
  if(b.lenderId)fail(422,'Lender assignment is available only after the application has been submitted.');
  if(type==='loan'&&b.applicant&&typeof b.applicant==='object'){
   product=String(b.loanType||'').trim();const allowed=['Personal Loan','Business Loan','Home Loan','Loan Against Property','Vehicle Loan','Gold Loan','Education Loan','Agriculture Loan','Industrial / MSME Loan'];if(!allowed.includes(product))fail(422,'Select a valid loan type.');
   const applicant=b.applicant,details=b.loanDetails&&typeof b.loanDetails==='object'?b.loanDetails:{};
   const requiredBase=['fullName','panNumber','aadhaarNumber','dob','gender','mobile','email','currentAddress','pincode','city','state','residenceType'];
   for(const key of requiredBase)if(!String(applicant[key]??'').trim())fail(422,`Complete the ${key.replace(/([A-Z])/g,' $1').toLowerCase()} field.`);
   const amount=Number(b.loanAmount);if(!Number.isFinite(amount)||amount<10000)fail(422,'The required loan amount must be at least ₹10,000.');
   if(!/^[A-Za-z\s.]{2,120}$/.test(String(applicant.fullName)))fail(422,'Enter the applicant name using letters only.');
   if(!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(applicant.panNumber)))fail(422,'Enter a valid PAN number.');
   if(!/^[2-9][0-9]{11}$/.test(String(applicant.aadhaarNumber)))fail(422,'Enter a valid 12-digit Aadhaar number.');
   if(!/^[6-9][0-9]{9}$/.test(String(applicant.mobile)))fail(422,'Enter a valid 10-digit mobile number.');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(applicant.email)))fail(422,'Enter a valid email address.');
   if(!/^[1-9][0-9]{5}$/.test(String(applicant.pincode)))fail(422,'Enter a valid 6-digit PIN code.');
   if(!applicant.sameAsCurrentAddress){for(const key of ['permanentAddress','permanentPincode','permanentCity','permanentState'])if(!String(applicant[key]||'').trim())fail(422,'Complete all permanent address fields.');if(!/^[1-9][0-9]{5}$/.test(String(applicant.permanentPincode)))fail(422,'Enter a valid permanent PIN code.');}
   if(applicant.consent!==true)fail(422,'Consent is required to submit the application.');
   const dob=new Date(String(applicant.dob)+'T00:00:00');if(Number.isNaN(dob.getTime())||dob>=new Date())fail(422,'Enter a valid date of birth.');let age=new Date().getFullYear()-dob.getFullYear();const md=new Date().getMonth()-dob.getMonth();if(md<0||(md===0&&new Date().getDate()<dob.getDate()))age--;if(product!=='Education Loan'&&age<21)fail(422,'The applicant must be at least 21 years old.');
   const requiredByLoan={
    'Personal Loan':['employmentType','employerName','companyType','netMonthlySalary','totalExperienceYears','salaryMode','loanPurpose'],
    'Business Loan':['businessName','entityType','natureOfBusiness','businessVintageYears','annualTurnover','netAnnualProfit','businessPremiseType','businessPincode'],
    'Home Loan':['employmentType','netIncome','propertyStatus','propertyType','propertyCity','propertyPincode','estimatedPropertyValue'],
    'Loan Against Property':['employmentType','netIncome','collateralType','ownershipStatus','occupancyStatus','propertyAddress','propertyPincode','estimatedMarketValue','existingMortgage'],
    'Vehicle Loan':['employmentType','netIncome','vehicleCategory','vehicleType','vehicleMakeModel','onRoadPrice','dealerName','downPayment'],
    'Gold Loan':['ornamentType','goldWeightGrams','goldPurity','valuationMode'],
    'Education Loan':['studentQualification','studyDestination','courseType','courseName','universityName','admissionStatus','totalCourseFee','coApplicantName','coApplicantRelation','coApplicantPan','coApplicantMobile','coApplicantIncome','collateralOffered'],
    'Agriculture Loan':['agricultureLoanPurpose','farmingType','landOwnership','landAreaAcres','cropOrActivity','annualAgricultureIncome'],
    'Industrial / MSME Loan':['businessName','industrialEntityType','natureOfBusiness','businessVintageYears','industrialPurpose','annualTurnover','netAnnualProfit','businessPremiseType','businessPincode']
   };
   for(const key of requiredByLoan[product]||[])if(!String(details[key]??'').trim())fail(422,`Complete the ${key.replace(/([A-Z])/g,' $1').toLowerCase()} field for ${product}.`);
   const allowedSelects={gender:['Male','Female','Other'],residenceType:['Owned','Rented','Parental','Company Provided'],employmentType:['Salaried','Self-Employed','Self-Employed Professional'],companyType:['Private Ltd','Public Ltd','Government/PSU','Partnership','Proprietorship'],salaryMode:['Bank Transfer','Cheque','Cash'],loanPurpose:['Medical','Wedding','Travel','Debt Consolidation','Home Renovation','Other'],entityType:['Proprietorship','Partnership','LLP','Private Limited'],industrialEntityType:['Proprietorship','Partnership','LLP','Private Limited','Public Limited'],natureOfBusiness:['Manufacturing','Trading','Services'],businessPremiseType:['Owned','Rented'],propertyStatus:['Ready to Move','Under Construction','Resale','Plot + Construction'],propertyType:['Apartment/Flat','Independent House/Villa','Residential Plot'],coApplicantRelation:['Father','Mother','Spouse','Guardian'],collateralType:['Residential','Commercial','Industrial','Non-Agricultural Plot'],ownershipStatus:['Solely Owned','Jointly Owned'],occupancyStatus:['Self-Occupied','Rented Out','Vacant'],existingMortgage:['Clear Title / Free','Already Mortgaged'],vehicleCategory:['New','Used'],vehicleType:['Private Car','Two-Wheeler','Commercial Vehicle'],goldPurity:['18K','22K','24K'],valuationMode:['Branch Visit','Doorstep Valuation'],studyDestination:['India','Abroad'],courseType:['Undergraduate','Postgraduate','Diploma','Doctorate'],admissionStatus:['Confirmed','Applied'],collateralOffered:['None','Residential Property','Fixed Deposit'],agricultureLoanPurpose:['Crop finance','Farm equipment','Tractor','Dairy / poultry','Irrigation','Land development','Other'],landOwnership:['Owned','Leased','Shared'],farmingType:['Crop cultivation','Horticulture','Dairy','Poultry','Mixed farming'],industrialPurpose:['Working capital','Plant & machinery','Expansion','Infrastructure','Purchase of raw materials','Other']};
   for(const [key,allowed] of Object.entries(allowedSelects)){const value=key==='gender'||key==='residenceType'?applicant[key]:details[key];if(value!==undefined&&value!==''&&!allowed.includes(String(value)))fail(422,`Select a valid ${key.replace(/([A-Z])/g,' $1').toLowerCase()}.`);}
   if(details.workEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(details.workEmail)))fail(422,'Enter a valid work email address.');
   if(details.gstNumber&&!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(details.gstNumber).toUpperCase()))fail(422,'Enter a valid GSTIN.');
   if(details.businessPincode&&!/^[1-9][0-9]{5}$/.test(String(details.businessPincode)))fail(422,'Enter a valid business PIN code.');
   if(details.propertyPincode&&!/^[1-9][0-9]{5}$/.test(String(details.propertyPincode)))fail(422,'Enter a valid property PIN code.');
   if(details.goldWeightGrams&&Number(details.goldWeightGrams)<1)fail(422,'Gold weight must be at least 1 gram.');
   if(product==='Education Loan'&&!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(details.coApplicantPan||'')))fail(422,'Enter a valid co-applicant PAN.');
   if(product==='Education Loan'&&!/^[6-9][0-9]{9}$/.test(String(details.coApplicantMobile||'')))fail(422,'Enter a valid co-applicant mobile number.');
   if(product==='Education Loan'&&details.studyDestination==='Abroad'&&!String(details.countryName||'').trim())fail(422,'Enter the destination country.');
   if(product==='Home Loan'&&details.hasCoApplicant){for(const key of ['coApplicantName','coApplicantRelation','coApplicantPan','coApplicantIncome'])if(!String(details[key]||'').trim())fail(422,'Complete all co-applicant details.');if(!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(details.coApplicantPan||'')))fail(422,'Enter a valid co-applicant PAN.');}
      for(const key of ['loanAmount','existingEmi']){const value=key==='loanAmount'?amount:Number(key==='existingEmi'?applicant.existingEmi:0);if(!Number.isFinite(value)||value<0)fail(422,'Enter a valid amount.');}
   const numericLoanFields=['netMonthlySalary','totalExperienceYears','businessVintageYears','annualTurnover','netAnnualProfit','netIncome','estimatedPropertyValue','estimatedMarketValue','onRoadPrice','downPayment','goldWeightGrams','totalCourseFee','coApplicantIncome','landAreaAcres','annualAgricultureIncome'];for(const key of numericLoanFields)if(details[key]!==undefined&&details[key]!==''&&(!Number.isFinite(Number(details[key]))||Number(details[key])<0))fail(422,`Enter a valid value for ${key.replace(/([A-Z])/g,' $1').toLowerCase()}.`);
   const key=applicationPiiKey();void key;
   encryptedPayload=encryptApplicationPii({applicant,loanDetails:details});
   const safeApplicant={fullName:applicant.fullName,panNumber:maskPii(applicant.panNumber),aadhaarNumber:maskPii(applicant.aadhaarNumber)};
   payload={loanType:product,loanAmount:amount,applicant:safeApplicant,loanDetails:{},existingEmi:Number(applicant.existingEmi||0),source:`${role}-portal`,submittedBy:{role,userId:uid},consentVersion:String(b.consentVersion||'loan-application-v1'),consentAt:new Date().toISOString()};
   customerName=String(role==='customer'?applicant.fullName:(b.customerName||applicant.fullName)).trim();customerPhone=String(role==='customer'?applicant.mobile:(b.customerPhone||applicant.mobile)).trim();customerEmail=String(role==='customer'?applicant.email:(b.customerEmail||applicant.email)).trim()||null;
  }else{
   product=String(b.product||'').trim().slice(0,160);if(!product)fail(422,'Choose a product.');if(role!=='customer'){customerName=String(b.customerName||'').trim().slice(0,120);customerPhone=String(b.customerPhone||'').replace(/\D/g,'');customerEmail=String(b.customerEmail||'').trim()||null;if(customerName.length<2||customerPhone.length!==10)fail(422,'Enter a valid customer name and 10-digit mobile number.');}const amount=String(b.amount||'').trim().slice(0,40),city=String(b.city||'').trim().slice(0,120),notes=String(b.notes||'').trim().slice(0,2000);payload={product,amount:amount||undefined,city:city||undefined,notes:notes||undefined,source:`${role}-portal`,submittedBy:{role,userId:uid}};if(type==='loan')payload.loan_type=product;else payload.insurance_type=product;
  }
  if(role!=='customer'){
   customerPhone=String(customerPhone||'').replace(/\D/g,'');
   if(!/^[6-9][0-9]{9}$/.test(customerPhone))fail(422,'Enter a valid 10-digit customer mobile number.');
   if(!customerId){
    const emailLookup=String(customerEmail||'').trim().toLowerCase();
    const [matchedCustomers]=await conn.execute("SELECT id,phone,email FROM customers WHERE phone=? OR (?<>'' AND LOWER(email)=?) LIMIT 2",[customerPhone,emailLookup,emailLookup]);
    if(matchedCustomers.length>1)fail(409,'The mobile number and email belong to different customer records. Verify the customer details before submitting.');
    if(matchedCustomers[0]){
     customerId=Number(matchedCustomers[0].id);
    }else{
     // Staff-created applications still need a real customer FK. The random password is never shown or sent,
     // so this record cannot be used to sign in until a separate account recovery/onboarding flow is completed.
     const hiddenPassword=crypto.randomBytes(32).toString('hex');
     try{
      const [createdCustomer]=await conn.execute('INSERT INTO customers(full_name,email,phone,password_hash) VALUES(?,?,?,?)',[customerName,customerEmail,customerPhone,await passwordHash(hiddenPassword)]);
      customerId=Number(createdCustomer.insertId);
     }catch(error){
      if(error.code==='ER_DUP_ENTRY')fail(409,'A customer account already exists with this mobile number or email. Search for that customer and select the existing record.');
      throw error;
     }
    }
   }
   if(!customerId)fail(422,'Select or create a customer record before submitting this application.');
  }
  if(isStaff&&type==='loan'&&b.applicant&&typeof b.applicant==='object'&&!b.confirmDuplicate){
   const requestedAmount=Number(b.loanAmount);
   if(Number.isFinite(requestedAmount)&&requestedAmount>0){
    const [duplicates]=await conn.execute("SELECT id,reference_number,product_name,status,submitted_at FROM applications WHERE customer_id=? AND application_type='loan' AND product_name=? AND status NOT IN ('Disbursed','Rejected','Withdrawn','Closed') AND CAST(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload_json,'$.loanAmount')),'0') AS DECIMAL(18,2))=CAST(? AS DECIMAL(18,2)) ORDER BY submitted_at DESC LIMIT 10",[customerId,product,requestedAmount]);
    if(duplicates.length)return json(res,409,{ok:false,error:role==='employee'?'An open loan request already exists for this lead with the same loan type and amount.':'An open loan request already exists for this customer with the same loan type and amount.',duplicateApplications:duplicates.map(item=>({referenceNumber:item.reference_number||`Application #${item.id}`,status:item.status,product:item.product_name,submittedAt:item.submitted_at}))});
   }
  }
  const [result]=await conn.execute("INSERT INTO applications(customer_id,assigned_employee_id,lender_id,application_type,product_name,customer_name,phone,email,payload_json,encrypted_payload,status) VALUES(?,?,?,?,?,?,?,?,?,?,'Submitted')",[customerId,role==='employee'?uid:null,lenderId,type,product,customerName,customerPhone,customerEmail,JSON.stringify(payload),encryptedPayload]);
  const ref=(type==='loan'?'SFSL':'SFSI')+new Date().getFullYear()+String(result.insertId).padStart(6,'0');await conn.execute('UPDATE applications SET reference_number=? WHERE id=?',[ref,result.insertId]);
  await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note,visibility) VALUES(?,?,?,'submitted','Submitted',?,'customer')",[result.insertId,uid,role,`Application submitted through the ${role} portal.`]);
  if(lenderId)await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,?,?,'lender_changed',NULL,?,?,'internal')",[result.insertId,uid,role,lenderName,'Initial lender selected when the application was created.']);
  await notifyCustomer(conn,customerId,result.insertId,'application.submitted',`We received your ${type} application ${ref}. We will keep you updated here.`);if(role==='employee')await notifyEmployee(conn,uid,result.insertId,'application.created',`You created application ${ref}; it is assigned to you.`);await audit(u,'application.submit','application',result.insertId,{applicationType:type,source:`${role}-portal`,customerId});return json(res,201,{ok:true,id:result.insertId,referenceNumber:ref,status:'Submitted'});
 }
 if(a==='create-lender'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can add lenders.');
  const name=String(b.name||'').trim().replace(/\s+/g,' ').slice(0,160);
  const dsaCode=String(b.dsaCode||'').trim().toUpperCase();
  if(name.length<2)fail(422,'Enter a valid lender name.');
  if(!/^[A-Z0-9][A-Z0-9._\/-]{0,63}$/.test(dsaCode))fail(422,'Enter a valid DSA code using letters, numbers, dots, underscores, slashes or hyphens.');
  try{
   const [result]=await conn.execute('INSERT INTO lenders(name,dsa_code) VALUES(?,?)',[name,dsaCode]);
   await audit(u,'lender.create','lender',result.insertId,{name,dsaCode});
   return json(res,201,{ok:true,id:result.insertId,name,dsaCode});
  }catch(error){
   if(error.code==='ER_DUP_ENTRY'){
    if(String(error.message||'').includes('uq_lender_dsa_code'))fail(409,'This DSA code is already assigned to another lender.');
    fail(409,'A lender with this name already exists.');
   }
   if(error.code==='ER_BAD_FIELD_ERROR')fail(409,'The DSA code database migration has not been applied yet.');
   throw error;
  }
 }
 if(a==='update-lender'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can manage lenders.');
  const id=Number(b.id),name=String(b.name||'').trim().replace(/\s+/g,' ').slice(0,160),dsaCode=String(b.dsaCode||'').trim().toUpperCase();
  if(!Number.isSafeInteger(id)||id<1)fail(422,'Select a valid lender.');
  if(name.length<2)fail(422,'Enter a valid lender name.');
  if(!/^[A-Z0-9][A-Z0-9._\/-]{0,63}$/.test(dsaCode))fail(422,'Enter a valid DSA code using letters, numbers, dots, underscores, slashes or hyphens.');
  try{
   const [result]=await conn.execute('UPDATE lenders SET name=?,dsa_code=? WHERE id=?',[name,dsaCode,id]);
   if(!result.affectedRows){const [exists]=await conn.execute('SELECT id FROM lenders WHERE id=?',[id]);if(!exists[0])fail(404,'Lender not found.');}
   await audit(u,'lender.update','lender',id,{name,dsaCode});
   return json(res,200,{ok:true,id,name,dsaCode});
  }catch(error){
   if(error.code==='ER_DUP_ENTRY'){
    if(String(error.message||'').includes('uq_lender_dsa_code'))fail(409,'This DSA code is already assigned to another lender.');
    fail(409,'A lender with this name already exists.');
   }
   if(error.code==='ER_BAD_FIELD_ERROR')fail(409,'The DSA code database migration has not been applied yet.');
   throw error;
  }
 }
 if(a==='set-lender-active'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can manage lenders.');
  const id=Number(b.id),isActive=b.isActive===true||b.isActive===1||b.isActive==='1';
  if(!Number.isSafeInteger(id)||id<1)fail(422,'Select a valid lender.');
  const [result]=await conn.execute('UPDATE lenders SET is_active=? WHERE id=?',[isActive?1:0,id]);
  if(!result.affectedRows){const [exists]=await conn.execute('SELECT id FROM lenders WHERE id=?',[id]);if(!exists[0])fail(404,'Lender not found.');}
  await audit(u,'lender.status','lender',id,{isActive});
  return json(res,200,{ok:true,id,isActive});
 }
 if(a==='set-lender'&&req.method==='POST'){
  if(!isAdmin)fail(403,'Only administrators can manage lender assignments.');
  const id=Number(b.id),lenderId=b.lenderId?Number(b.lenderId):null,app=await appAccess(u,id);
  let lender=null;
  if(lenderId){
   const [rows]=await conn.execute('SELECT id,name FROM lenders WHERE id=? AND is_active=1',[lenderId]);
   lender=rows[0];if(!lender)fail(422,'Select an active lender.');
  }
  const [oldRows]=await conn.execute('SELECT l.id,l.name FROM applications a LEFT JOIN lenders l ON l.id=a.lender_id WHERE a.id=?',[id]);
  const old=oldRows[0]?.id?oldRows[0]:null;
  if(Number(old?.id||0)===Number(lender?.id||0))return json(res,200,{ok:true,unchanged:true});
  const tx=await db().getConnection();
  try{
   await tx.beginTransaction();
   await tx.execute('UPDATE applications SET lender_id=? WHERE id=?',[lenderId,id]);
   await tx.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,?,?,'lender_changed',?,?,?,'internal')",
    [id,uid,role,old?.name||'Not assigned',lender?.name||'Not assigned',String(b.note||'').trim().slice(0,1000)||null]);
   await tx.commit();
  }catch(error){await tx.rollback();throw error;}finally{tx.release();}
  await audit(u,'application.lender','application',id,{from:old?.name||null,to:lender?.name||null});
  if(app.assigned_employee_id&&Number(app.assigned_employee_id)!==uid)await notifyEmployee(conn,app.assigned_employee_id,id,'application.lender',`Lender assignment for ${app.reference_number} changed to ${lender?.name||'Not assigned'}.`);
  return json(res,200,{ok:true});
 }
 fail(400,`Unknown portal action: ${a || '(missing action)'}. Refresh the portal to load the latest version; if it continues, check that node-api.js and portal/portal.js are from the same release.`);
}
// Multipart parser for a single uploaded file plus ordinary text fields.
async function multipart(req, limit = 8 * 1024 * 1024 + 256 * 1024) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) fail(413, 'Files must be 8 MB or smaller.');
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  const contentType = String(req.headers['content-type'] || '');
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) fail(400, 'Invalid upload request. Please choose the file again.');
  const boundary = Buffer.from('--' + (match[1] || match[2]).trim());
  const fields = {}; let file = null; let position = 0;
  while ((position = buffer.indexOf(boundary, position)) >= 0) {
    position += boundary.length;
    if (buffer.subarray(position, position + 2).toString() === '--') break;
    if (buffer.subarray(position, position + 2).toString() === '\r\n') position += 2;
    const headerEnd = buffer.indexOf('\r\n\r\n', position);
    if (headerEnd < 0) break;
    const header = buffer.subarray(position, headerEnd).toString('utf8');
    const nextBoundary = buffer.indexOf(boundary, headerEnd + 4);
    if (nextBoundary < 0) break;
    const dataEnd = Math.max(headerEnd + 4, nextBoundary - 2);
    const data = buffer.subarray(headerEnd + 4, dataEnd);
    const disposition = header.match(/content-disposition:\s*form-data;([^\r\n]+)/i);
    const nameMatch = disposition && disposition[1].match(/(?:^|;)\s*name="([^"]*)"/i);
    const fileMatch = disposition && disposition[1].match(/(?:^|;)\s*filename="([^"]*)"/i);
    const mimeMatch = header.match(/content-type:\s*([^\r\n]+)/i);
    if (nameMatch) {
      if (fileMatch && fileMatch[1]) {
        file = { field: nameMatch[1], name: path.basename(fileMatch[1]), mime: (mimeMatch?.[1] || 'application/octet-stream').trim(), data };
      } else if (!fileMatch) {
        fields[nameMatch[1]] = data.toString('utf8');
      }
    }
    position = nextBoundary;
  }
  return { fields, file };
}

function validateUploadedFile(file) {
  if (!file || !file.data || !file.data.length) fail(422, 'Choose a document before uploading. Your selected file will remain available if validation fails.');
  if (file.data.length > 8 * 1024 * 1024) fail(413, 'Files must be 8 MB or smaller.');
  const extension = path.extname(file.name).toLowerCase();
  let mime;
  if (file.data.subarray(0, 5).toString() === '%PDF-') mime = 'application/pdf';
  else if (file.data[0] === 0xff && file.data[1] === 0xd8 && file.data[2] === 0xff) mime = 'image/jpeg';
  else if (file.data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) mime = 'image/png';
  else fail(422, 'This file is not a valid PDF, JPG or PNG. Please choose a supported document.');
  const allowed = { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] };
  if (!allowed[mime].includes(extension)) fail(422, 'The file extension does not match its content. Please choose the original file.');
  return mime;
}

async function documents(req, res, url) {
  const user = await currentUser(req, res);
  if (!user) fail(401, 'Please sign in to continue.');
  const role = user.role, uid = Number(user.id), conn = db();
  if (req.method === 'POST') {
    if (!['customer','employee','admin'].includes(role)) fail(403, 'Not authorized to upload documents.');
    const { fields, file } = await multipart(req);
    if (!file || file.field !== 'document') fail(422, 'Choose a document before uploading.');
    const mime = validateUploadedFile(file);
    const requestId = Number(fields.requestId || 0);
    const applicationId = Number(fields.applicationId || 0);
    let request = null;
    let application = null;
    if (requestId) {
      const [rows] = await conn.execute('SELECT r.*,a.customer_id,a.assigned_employee_id,a.reference_number FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE r.id=?', [requestId]);
      request = rows[0];
      if (!request) fail(404, 'This document request could not be found.');
      if (role === 'customer' && Number(request.customer_id) !== uid) fail(404, 'This document request could not be found in your account.');
      if (role === 'employee' && Number(request.assigned_employee_id || 0) !== uid) fail(403, 'This application is not assigned to you.');
      if (role === 'admin' && !request.application_id) fail(404, 'This document request could not be found.');
      if (request.status === 'Accepted') fail(409, 'This document has already been accepted.');
    } else if (applicationId) {
      application = await appAccess(user, applicationId);
      if (application.status === 'Closed' || application.status === 'Withdrawn') fail(409, 'Additional documents cannot be uploaded to a closed or withdrawn application. Please contact support if you need help.');
    } else if (fields.action !== 'library') {
      fail(422, 'Choose an application or document request for this upload.');
    }
    const directory = path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR || path.join(__dirname, 'private-storage'));
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    const storedName = crypto.randomBytes(24).toString('hex') + ({ 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }[mime]);
    const storagePath = path.join(directory, storedName);
    fs.writeFileSync(storagePath, file.data, { flag: 'wx', mode: 0o600 });
    try {
      let result;
      if (request) {
        [result] = await conn.execute('INSERT INTO documents(request_id,customer_id,uploaded_by,uploaded_by_type,original_name,stored_name,storage_path,mime_type,size_bytes) VALUES(?,?,?,?,?,?,?,?,?)', [requestId, request.customer_id, uid, role, file.name.slice(0, 255), storedName, storedName, mime, file.data.length]);
        await conn.execute("UPDATE document_requests SET status='Uploaded',review_note=NULL WHERE id=?", [requestId]);
        await conn.execute('INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note,visibility) VALUES(?,?,?,?,?,?,?)', [request.application_id, uid, role, 'document_uploaded', file.name.slice(0,255), `${role === 'customer' ? 'Customer' : 'Staff'} uploaded a requested document.`, role === 'customer' ? 'customer' : 'internal']);
        if(role==='customer'){const detail=`The customer uploaded ${request.document_name} for application ${request.reference_number}.`;if(request.assigned_employee_id)await notifyEmployee(conn,request.assigned_employee_id,request.application_id,'application.document_uploaded',detail);const [[employeeContact]]=await conn.execute('SELECT email,full_name FROM employees WHERE id=?',[request.assigned_employee_id||0]);if(employeeContact?.email)await sendPortalEmail(employeeContact.email,`Customer uploaded a document · ${request.reference_number}`,`${detail}\n\nPlease review the uploaded file in the employee portal.`);}else{const detail=`A requested document (${request.document_name}) has been uploaded for application ${request.reference_number}.`;await notifyCustomer(conn,request.customer_id,request.application_id,'application.document_uploaded',detail);const [[customerContact]]=await conn.execute('SELECT email,full_name FROM customers WHERE id=?',[request.customer_id]);if(customerContact?.email)await sendPortalEmail(customerContact.email,`Document uploaded · ${request.reference_number}`,`${detail}\n\nSign in to your customer portal to view the document status.`);}
      } else {
        const category = String(fields.category || 'Other').trim().slice(0, 80) || 'Other';
        const displayName = String(fields.documentName || '').trim().slice(0, 150);
        if (applicationId && !displayName) fail(422, 'Enter a document name so your advisor can identify this file.');
        const extension = path.extname(file.name);
        const originalName = (displayName ? `${displayName}${extension}` : file.name).slice(0, 255);
        [result] = await conn.execute('INSERT INTO documents(request_id,application_id,customer_id,category,uploaded_by,uploaded_by_type,original_name,stored_name,storage_path,mime_type,size_bytes) VALUES(NULL,?,?,?,?,?,?,?,?,?,?)', [applicationId || null, application?.customer_id || (role==='customer'?uid:null), category, uid, role, originalName, storedName, storedName, mime, file.data.length]);
        if (application) {
          await conn.execute('INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note,visibility) VALUES(?,?,?,?,?,?,?)', [application.id, uid, role, 'document_uploaded', originalName, `${role === 'customer' ? 'Customer' : 'Staff'} uploaded an additional document (${category}).`, role === 'customer' ? 'customer' : 'internal']);
          if(role==='customer'){const detail=`The customer added ${originalName} to application ${application.reference_number}.`;if(application.assigned_employee_id)await notifyEmployee(conn,application.assigned_employee_id,application.id,'application.document_uploaded',detail);const [[employeeContact]]=await conn.execute('SELECT email FROM employees WHERE id=?',[application.assigned_employee_id||0]);if(employeeContact?.email)await sendPortalEmail(employeeContact.email,`Customer added a document · ${application.reference_number}`,detail);}else{const detail=`A document was added to your application ${application.reference_number}.`;await notifyCustomer(conn, application.customer_id, application.id, 'application.document_uploaded', detail);const [[customerContact]]=await conn.execute('SELECT email FROM customers WHERE id=?',[application.customer_id]);if(customerContact?.email)await sendPortalEmail(customerContact.email,`A document was added · ${application.reference_number}`,detail);}
        }
      }
      await audit(user, 'document.upload', 'document', result.insertId, { requestId: requestId || null, applicationId: applicationId || request?.application_id || null, library: !request && !application });
      return json(res, 201, { ok: true, message: request ? 'Document uploaded successfully.' : application ? 'Document added to this application.' : 'Document added to your secure library.' });
    } catch (error) {
      try { fs.unlinkSync(storagePath); } catch (_) { /* cleanup is best effort */ }
      throw error;
    }
  }
  if (req.method === 'DELETE') {
    if (!['customer','employee','admin'].includes(role)) fail(403, 'Not authorized to remove documents.');
    const id = Number(url.searchParams.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) fail(422, 'Choose a valid document.');
    const [rows] = await conn.execute('SELECT d.*,COALESCE(r.application_id,d.application_id) application_id,r.status request_status,a.customer_id application_customer_id,a.assigned_employee_id FROM documents d LEFT JOIN document_requests r ON r.id=d.request_id LEFT JOIN applications a ON a.id=COALESCE(r.application_id,d.application_id) WHERE d.id=? LIMIT 1', [id]);
    const doc = rows[0];
    if (!doc) fail(404, 'Document not found.');
    if (role === 'customer' && Number(doc.customer_id || doc.application_customer_id || 0) !== uid) fail(404, 'Document not found in your account.');
    if (role === 'employee' && (!doc.application_id || Number(doc.assigned_employee_id || 0) !== uid)) fail(403, 'This application is not assigned to you.');
    if (doc.request_id && doc.request_status === 'Accepted') fail(409, 'This document has already been accepted and cannot be deleted.');
    const directory = path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR || path.join(__dirname, 'private-storage'));
    const storedPath = path.resolve(directory, doc.stored_name);
    if (!storedPath.startsWith(directory + path.sep)) fail(400, 'Invalid document storage path.');
    await conn.execute('DELETE FROM documents WHERE id=?', [id]);
    if (doc.request_id) await conn.execute("UPDATE document_requests SET status='Requested',review_note=NULL WHERE id=?", [doc.request_id]);
    try { if (fs.existsSync(storedPath)) fs.unlinkSync(storedPath); } catch (error) { console.error('[document-delete] file cleanup:', error.message); }
    await audit(user, 'document.delete', 'document', id, { requestId: doc.request_id || null, applicationId: doc.application_id || null });
    return json(res, 200, { ok: true, message: 'Document removed.' });
  }
  if (req.method === 'GET') {
    const id = Number(url.searchParams.get('id'));
    const [rows] = await conn.execute('SELECT d.*,COALESCE(r.application_id,d.application_id) application_id,COALESCE(a.customer_id,d.customer_id) customer_id,a.assigned_employee_id FROM documents d LEFT JOIN document_requests r ON r.id=d.request_id LEFT JOIN applications a ON a.id=COALESCE(r.application_id,d.application_id) WHERE d.id=?', [id]);
    const document = rows[0];
    if (!document) fail(404, 'Document not found.');
    if (role === 'customer' && Number(document.customer_id) !== uid) fail(404, 'Document not found.');
    if (role === 'employee' && (!document.application_id || Number(document.assigned_employee_id) !== uid)) fail(403, 'This application is not assigned to you.');
    if (!['customer', 'employee', 'admin'].includes(role)) fail(403, 'Not authorized.');
    const storedPath = path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR || path.join(__dirname, 'private-storage'), document.stored_name);
    if (!fs.existsSync(storedPath)) fail(404, 'Stored document is unavailable.');
    await audit(user, 'document.download', 'document', id);
    res.writeHead(200, { 'Content-Type': document.mime_type, 'Content-Length': fs.statSync(storedPath).size, 'Content-Disposition': `${url.searchParams.get('view') === '1' ? 'inline' : 'attachment'}; filename="${String(document.original_name).replace(/[\r\n"\\]/g, '_')}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return fs.createReadStream(storedPath).pipe(res);
  }
  fail(405, 'Method not allowed.');
}

async function employeeHrDocuments(req,res,url){
 const user=await currentUser(req,res);if(!user)fail(401,'Please sign in to continue.');const role=user.role,uid=Number(user.id),conn=db();
 if(req.method==='GET'){
  const id=Number(url.searchParams.get('id')||0);
  if(id){const [rows]=await conn.execute('SELECT * FROM employee_hr_documents WHERE id=?',[id]);const doc=rows[0];if(!doc)fail(404,'HR document not found.');if(role==='employee'&&Number(doc.employee_id)!==uid)fail(404,'HR document not found.');if(!['employee','admin'].includes(role))fail(403,'Not authorized.');const directory=path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR||path.join(__dirname,'private-storage'),'hr-documents');const storedPath=path.resolve(directory,doc.stored_name);if(!storedPath.startsWith(directory+path.sep)||!fs.existsSync(storedPath))fail(404,'Stored HR document is unavailable.');await audit(user,'employee.hr_document.download','employee_hr_document',id);res.writeHead(200,{'Content-Type':doc.mime_type,'Content-Length':fs.statSync(storedPath).size,'Content-Disposition':`attachment; filename="${String(doc.original_name).replace(/[\r\n"\\]/g,'_')}"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return fs.createReadStream(storedPath).pipe(res);}
  if(!['employee','admin'].includes(role))fail(403,'Not authorized.');const [documents]=await conn.execute('SELECT id,category,title,created_at FROM employee_hr_documents WHERE employee_id=? ORDER BY created_at DESC',[uid]);let employees=[];if(role==='admin')[employees]=await conn.execute("SELECT id,full_name,employee_code,is_active FROM employees WHERE role='employee' AND email NOT LIKE 'former-%@inactive.invalid' ORDER BY is_active DESC,full_name");
  const [[employee]]=await conn.execute('SELECT id,full_name,email,phone,role,team_name,job_title,employee_code,employment_type,date_of_joining,esic_number,uan_number,address_line1,address_line2,city,district,mandal,state,postal_code,is_active FROM employees WHERE id=?',[uid]);
  const [compRows]=await conn.execute('SELECT annual_ctc,monthly_ctc,effective_from,change_reason FROM employee_compensation_history WHERE employee_id=? ORDER BY effective_from DESC,id DESC LIMIT 2',[uid]);
  const hasAddress=!!(employee?.address_line1&&employee?.city&&employee?.state&&employee?.postal_code),hasJoin=!!employee?.date_of_joining,hasComp=compRows.length>0;
  const uploaded=category=>documents.some(d=>String(d.category||'').toLowerCase()===category.toLowerCase());
  const templates=[
   {id:'appointment-letter',title:'Appointment letter',category:'Employment',description:'Appointment particulars from your recorded joining and compensation details.',available:hasJoin&&hasComp&&!!employee?.job_title,reason:'HR must record your joining date, designation and compensation before this letter can be generated.'},
   {id:'address-proof',title:'HR / address proof letter',category:'Employment',description:'Employment and current address verification for official use.',available:hasAddress&&hasJoin,reason:'Complete your address, joining date and postal code in My Profile first.'},
   {id:'hike-letter',title:'Hike / compensation revision letter',category:'Compensation',description:'Your latest compensation revision compared with the previous recorded revision.',available:compRows.length>=2,reason:'A previous and a revised CTC record are required. Ask HR to record the compensation revision.'},
   {id:'salary-certificate',title:'Salary certificate',category:'Compensation',description:'Current annual and monthly CTC as recorded by HR.',available:hasComp,reason:'HR has not recorded your current compensation details.'},
   {id:'esic-letter',title:'ESIC details confirmation',category:'Statutory',description:'Company confirmation of the ESIC number recorded in your profile.',available:!!employee?.esic_number,reason:'No ESIC number is recorded in your employee profile.',disclaimer:'Company-issued details confirmation only; this is not an ESIC-issued certificate.'},
   {id:'uan-letter',title:'UAN / PF details confirmation',category:'Statutory',description:'Confirmation of the UAN recorded in your employee profile.',available:!!employee?.uan_number,reason:'No UAN is recorded in your employee profile.'},
   {id:'service-letter',title:'Service / experience letter',category:'Exit',description:'HR issues this after completed offboarding and sends the PDF to your registered email.',available:false,reason:'Issued by HR after your last working day. It is sent as a PDF attachment because portal access closes after offboarding.'},
   {id:'relieving-letter',title:'Relieving letter',category:'Exit',description:'Relieving confirmation after completion of the exit process.',available:false,reason:'Issued by HR after your last working day. It is sent as a PDF attachment because portal access closes after offboarding.'},
   {id:'form-16',title:'Form 16',category:'Tax',description:'Tax certificate issued by HR / payroll after the relevant financial year.',available:uploaded('Form 16'),reason:'Form 16 requires verified TDS and tax computation data. HR must upload the issued certificate.'},
   {id:'form-12b',title:'Form 12B',category:'Tax',description:'Previous-employer income and TDS declaration copy.',available:uploaded('Form 12B'),reason:'Form 12B depends on previous-employer income and TDS records. HR must upload the verified document.'}
  ].map(t=>({...t,uploaded:uploaded(t.title)}));
  return json(res,200,{ok:true,documents,employees,templates});
 }
 if(req.method==='POST'){
  if(role!=='admin'&&role!=='employee')fail(403,'Not authorized.');
  if(String(req.headers['content-type']||'').includes('application/json')){
   const payload=await body(req),type=String(payload.type||'');if(payload.action!=='generate')fail(422,'Choose a valid document action.');
   if(role==='admin'&&['service-letter','relieving-letter'].includes(type)){const targetId=Number(payload.employeeId);if(!Number.isSafeInteger(targetId)||targetId<1)fail(422,'Select an employee.');const [[target]]=await conn.execute("SELECT id,full_name,email,phone,role,team_name,job_title,employee_code,date_of_joining FROM employees WHERE id=? AND role='employee' AND email NOT LIKE 'former-%@inactive.invalid'",[targetId]);if(!target)fail(404,'Employee record or registered email is unavailable.');const [exitRows]=await conn.execute("SELECT status,requested_last_working_day,approved_last_working_day,offboarded_at FROM employee_exit_requests WHERE employee_id=? ORDER BY created_at DESC LIMIT 1",[targetId]);const exit=exitRows[0];if(!exit||exit.status!=='Completed'||!target.date_of_joining)fail(409,'Service and relieving letters can be issued only after HR completes the exit process.');const lastDay=dateKeyDb(exit.approved_last_working_day||exit.requested_last_working_day||exit.offboarded_at);const docTitle=type==='service-letter'?'Service / Experience Certificate':'Relieving Letter';const fields=[['Employee name',target.full_name],['Employee ID',target.employee_code||'Not recorded'],['Designation',target.job_title],['Department',target.team_name],['Date of joining',dateKeyDb(target.date_of_joining)],['Last working day',lastDay]];const paragraphs=type==='service-letter'?[`This is to certify that ${target.full_name} was employed with Sobhakrita Fintech Solutions Pvt. Ltd. as ${target.job_title||'an employee'} in the ${target.team_name||'relevant'} department from ${dateKeyDb(target.date_of_joining)} to ${lastDay}.`,`During the period of employment, the employee was associated with the organisation in the capacity recorded above. We thank the employee for the services rendered and wish them success in future endeavours.`]:[`This is to confirm that ${target.full_name} was employed with Sobhakrita Fintech Solutions Pvt. Ltd. as ${target.job_title||'an employee'} from ${dateKeyDb(target.date_of_joining)} to ${lastDay}.`,`The employee's exit formalities have been completed and the employee was relieved from duties effective ${lastDay}. We wish them success in future endeavours.`];const reference=`HR-${targetId}-${type.toUpperCase()}-${Date.now()}`;const pdf=makeHrLetterPdf({title:docTitle,employee:target,fields:[],paragraphs,reference,layout:'formal-letter'});const directory=path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR||path.join(__dirname,'private-storage'),'hr-documents');fs.mkdirSync(directory,{recursive:true,mode:0o700});const storedName=crypto.randomBytes(24).toString('hex')+'.pdf';fs.writeFileSync(path.join(directory,storedName),pdf,{flag:'wx',mode:0o600});const filename=`${type}-${String(target.employee_code||targetId).replace(/[^a-zA-Z0-9_-]/g,'_')}.pdf`;try{const [saved]=await conn.execute('INSERT INTO employee_hr_documents(employee_id,category,title,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES(?,?,?,?,?,?,?,?)',[targetId,type==='service-letter'?'Service Letter':'Relieving Letter',docTitle,filename,storedName,'application/pdf',pdf.length,uid]);await audit(user,'employee.hr_document.generate','employee_hr_document',saved.insertId,{employeeId:targetId,documentType:type,reference});const emailed=await sendPortalEmail(target.email,`${docTitle} · Sobhakrita Fintech Solutions`,`${target.full_name},\n\nPlease find your ${docTitle.toLowerCase()} attached as a PDF. This document was issued by Human Resources after completion of your exit formalities.\n\nSobhakrita Fintech Solutions`,[{filename,content:pdf,contentType:'application/pdf'}]);return json(res,201,{ok:true,documentId:saved.insertId,emailed,message:emailed?`${docTitle} generated, saved and emailed as a PDF attachment.`:`${docTitle} generated and saved. Email delivery was not confirmed; download the saved PDF from this page.`});}catch(error){try{fs.unlinkSync(path.join(directory,storedName));}catch(_){}throw error;}}
   if(role!=='employee')fail(403,'Employees can generate documents only for their own profile.');
   const [[employee]]=await conn.execute('SELECT id,full_name,email,phone,role,team_name,job_title,employee_code,employment_type,date_of_joining,esic_number,uan_number,address_line1,address_line2,city,district,mandal,state,postal_code FROM employees WHERE id=? AND is_active=1',[uid]);if(!employee)fail(404,'Employee record not found.');
   const [compRows]=await conn.execute('SELECT annual_ctc,monthly_ctc,effective_from,change_reason FROM employee_compensation_history WHERE employee_id=? ORDER BY effective_from DESC,id DESC LIMIT 2',[uid]);const latest=compRows[0],previous=compRows[1];const date=dateKeyDb;
   let title='',fields=[],paragraphs=[],table=null;
   if(type==='appointment-letter'){if(!employee.date_of_joining||!latest||!employee.job_title)fail(409,'Appointment letter is unavailable until HR records your joining date, designation and compensation.');title='Appointment Letter';fields=[['Employee name',employee.full_name],['Employee ID',employee.employee_code||'Not recorded'],['Designation',employee.job_title],['Department',employee.team_name],['Employment type',employee.employment_type],['Date of joining',date(employee.date_of_joining)],['Annual CTC',`INR ${Number(latest.annual_ctc).toFixed(2)}`],['Monthly CTC',`INR ${Number(latest.monthly_ctc).toFixed(2)}`],['Compensation effective from',date(latest.effective_from)]];paragraphs=['This appointment record copy confirms the particulars currently maintained in the company HR system. It does not create or amend contractual terms that are not represented in the underlying HR records.'];}
   else if(type==='address-proof'){const address=[employee.address_line1,employee.address_line2,employee.city,employee.district,employee.mandal,employee.state,employee.postal_code].filter(Boolean).join(', ');if(!employee.date_of_joining||!employee.address_line1||!employee.city||!employee.state||!employee.postal_code)fail(409,'Address proof is unavailable until your complete address and joining date are recorded.');title='Employment and Address Verification Letter';fields=[];paragraphs=[`This is to certify that ${employee.full_name} (Employee ID: ${employee.employee_code||'Not recorded'}) is employed with Sobhakrita Fintech Solutions Pvt. Ltd. as ${employee.job_title||'an employee'}${employee.team_name?` in the ${employee.team_name} department`:''}. The employee joined the organisation on ${date(employee.date_of_joining)}.`,`As per the residential address declared by the employee and maintained in our HR records, the address is: ${address}.`,`This letter is issued at the employee’s request for address and employment verification. It confirms only the particulars maintained in company records and is not a government-issued identity or residence proof.`];}
   else if(type==='hike-letter'){if(compRows.length<2)fail(409,'A compensation revision letter requires two recorded compensation entries.');title='Compensation Revision Letter';fields=[['Employee name',employee.full_name],['Employee ID',employee.employee_code||'Not recorded'],['Designation',employee.job_title],['Previous annual CTC',`INR ${Number(previous.annual_ctc).toFixed(2)}`],['Revised annual CTC',`INR ${Number(latest.annual_ctc).toFixed(2)}`],['Previous monthly CTC',`INR ${Number(previous.monthly_ctc).toFixed(2)}`],['Revised monthly CTC',`INR ${Number(latest.monthly_ctc).toFixed(2)}`],['Effective from',date(latest.effective_from)],['Revision note',latest.change_reason||'Compensation revision']];paragraphs=['This letter records the compensation revision entered by Human Resources. All figures reflect the compensation history currently maintained in the employee portal.'];}
   else if(type==='salary-certificate'){if(!latest)fail(409,'Salary certificate is unavailable until HR records your compensation.');title='Salary Certificate';fields=[['Employee name',employee.full_name],['Employee ID',employee.employee_code||'Not recorded'],['Designation',employee.job_title],['Department',employee.team_name],['Date of joining',date(employee.date_of_joining)],['Annual CTC',`INR ${Number(latest.annual_ctc).toFixed(2)}`],['Monthly CTC',`INR ${Number(latest.monthly_ctc).toFixed(2)}`],['Effective from',date(latest.effective_from)]];paragraphs=['This certificate reflects the CTC recorded by Human Resources. CTC is not the same as monthly take-home pay or a guarantee of a particular net salary.'];}
   else if(type==='esic-letter'){if(!employee.esic_number)fail(409,'ESIC details confirmation is unavailable because no ESIC number is recorded.');title='ESIC Details Confirmation';fields=[['Employee name',employee.full_name],['Employee ID',employee.employee_code||'Not recorded'],['ESIC number',employee.esic_number],['Designation',employee.job_title],['Department',employee.team_name]];paragraphs=['This company-issued confirmation reproduces the ESIC number recorded in the employee profile. It is not an ESIC-issued certificate, registration card or proof of active statutory coverage.'];}
   else if(type==='uan-letter'){if(!employee.uan_number)fail(409,'UAN confirmation is unavailable because no UAN is recorded.');title='UAN / Provident Fund Details Confirmation';fields=[['Employee name',employee.full_name],['Employee ID',employee.employee_code||'Not recorded'],['UAN',employee.uan_number],['Date of joining',date(employee.date_of_joining)],['Designation',employee.job_title]];paragraphs=['This employer-issued confirmation reflects the UAN recorded in the employee profile. It is not a statement of PF balance or contribution history.'];}
   else fail(422,'This document must be issued by HR and cannot be generated from the available employee records.');
   const reference=`HR-${uid}-${type.toUpperCase()}-${Date.now()}`;const pdf=makeHrLetterPdf({title,employee,fields,paragraphs,reference,layout:type==='address-proof'?'formal-letter':'structured'});await audit(user,'employee.hr_document.generate','employee',uid,{documentType:type,reference});const filename=`${type}-${String(employee.employee_code||uid).replace(/[^a-zA-Z0-9_-]/g,'_')}.pdf`;res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':pdf.length,'Content-Disposition':`attachment; filename="${filename}"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(pdf);
  }
  if(role!=='admin')fail(403,'Only administrators can upload HR documents.');const {fields,file}=await multipart(req);if(!file||file.field!=='document')fail(422,'Choose a document to upload.');const mime=validateUploadedFile(file),eid=Number(fields.employeeId),category=String(fields.category||'Other').trim().slice(0,80),title=String(fields.title||'').trim().slice(0,160);if(!Number.isSafeInteger(eid)||eid<1||!title)fail(422,'Choose an employee and enter a document title.');const [emp]=await conn.execute("SELECT id,full_name,email,is_active FROM employees WHERE id=? AND role='employee' AND email NOT LIKE 'former-%@inactive.invalid'",[eid]);if(!emp[0])fail(422,'Select an employee with a retained contact email.');const directory=path.resolve(process.env.SOBHAKRITA_UPLOAD_DIR||path.join(__dirname,'private-storage'),'hr-documents');fs.mkdirSync(directory,{recursive:true,mode:0o700});const ext=path.extname(file.name).toLowerCase(),storedName=crypto.randomBytes(24).toString('hex')+({'application/pdf':'.pdf','image/jpeg':'.jpg','image/png':'.png'}[mime]);const storedPath=path.join(directory,storedName);fs.writeFileSync(storedPath,file.data,{flag:'wx',mode:0o600});try{const originalName=String(file.name).replace(/[\r\n]/g,'_').slice(0,255);const [result]=await conn.execute('INSERT INTO employee_hr_documents(employee_id,category,title,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES(?,?,?,?,?,?,?,?)',[eid,category,title,originalName,storedName,mime,file.data.length,uid]);await audit(user,'employee.hr_document.upload','employee_hr_document',result.insertId,{employeeId:eid,category});const [[contact]]=await conn.execute('SELECT email,full_name FROM employees WHERE id=?',[eid]);const message=emp[0].is_active?`HR has shared a new document with you: ${title} (${category}). Sign in to your employee portal and open Employment → Document library to download it.`:`HR has issued your document: ${title} (${category}). Your portal access may have ended after offboarding; the PDF is attached to this email.`;if(emp[0].is_active)await conn.execute('INSERT INTO employee_notifications(employee_id,event_key,detail) VALUES(?,?,?)',[eid,'hr.document_shared',message]);if(contact?.email)await sendPortalEmail(contact.email,`HR document available · ${title}`,`${contact.full_name||'Employee'},\n\n${message}\n\nSobhakrita Fintech Solutions`,[{filename:originalName,content:file.data,contentType:mime}]);return json(res,201,{ok:true,message:'Employee document uploaded and shared.'});}catch(error){try{fs.unlinkSync(storedPath);}catch(_){}throw error;}
 }
 fail(405,'Method not allowed.');
}

async function submitApplication(req,res,payload){
 const formType=String(payload?.formType||'');if(!['application','insuranceApplication'].includes(formType))return false;
 // Legacy public-form endpoint is intentionally disabled. Formal applications
 // must use the authenticated portal workflow, which validates and encrypts KYC.
 return json(res,410,{ok:false,code:'USE_SECURE_PORTAL',error:'Formal applications must be submitted from the secure customer portal. Please sign in and use Submit application.'});
}

async function profilePhoto(req,res){
 const u=await currentUser(req,res);if(!u)fail(401,'Please sign in to continue.');
 let role=u.role,uid=Number(u.id);const entity=role==='customer'?'customers':'employees';
 if(req.method==='GET'){
  const targetType=String(new URL(req.url,'http://localhost').searchParams.get('userType')||'');
  const targetId=Number(new URL(req.url,'http://localhost').searchParams.get('userId')||0);
  if(targetType||targetId){if(!['employee','admin'].includes(u.role)||targetType!=='employee'||!Number.isSafeInteger(targetId)||targetId<1)fail(403,'Profile photo access is not allowed.');const [target]=await db().execute(u.role==='admin'?'SELECT id FROM employees WHERE id=? AND is_active=1':'SELECT id FROM employees e WHERE e.id=? AND e.is_active=1 AND (COALESCE(e.team_name,\'Operations\')=(SELECT COALESCE(team_name,\'Operations\') FROM employees WHERE id=?) OR e.id=(SELECT manager_id FROM employees WHERE id=?) OR e.manager_id=?)',[targetId,...(u.role==='admin'?[]:[u.id,u.id,u.id])]);if(!target[0])fail(404,'Employee not found.');role='employee';uid=targetId;}
  const avatar=avatarFor(role,uid);if(!avatar)fail(404,'No profile photo.');res.writeHead(200,{'Content-Type':avatar.mime,'Content-Length':fs.statSync(avatar.path).size,'Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'});return fs.createReadStream(avatar.path).pipe(res);
 }
 if(req.method==='POST'){
  const {file}=await multipart(req);if(!file||!file.data.length)fail(422,'Select a photo to upload.');if(file.data.length>4*1024*1024)fail(413,'Profile photos must be 4 MB or smaller.');
  let mime;if(file.data[0]===0xff&&file.data[1]===0xd8&&file.data[2]===0xff)mime='image/jpeg';else if(file.data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime='image/png';else if(file.data.subarray(0,4).toString()==='RIFF'&&file.data.subarray(8,12).toString()==='WEBP')mime='image/webp';else fail(422,'Choose a JPG, PNG or WebP image.');
  const dir=avatarDir();fs.mkdirSync(dir,{recursive:true,mode:0o700});const target=path.join(dir,`${role}-${uid}${AVATAR_TYPES[mime][0]}`),temp=target+'.tmp';fs.writeFileSync(temp,file.data,{mode:0o600});for(const exts of Object.values(AVATAR_TYPES))for(const ext of exts){try{fs.unlinkSync(path.join(dir,`${role}-${uid}${ext}`));}catch{}}fs.renameSync(temp,target);
  await audit(u,'account.photo_update',entity,uid);const stat=fs.statSync(target);return json(res,200,{ok:true,photo:true,photo_version:Math.round(stat.mtimeMs)});
 }
 if(req.method==='DELETE'){const dir=avatarDir();let removed=false;for(const exts of Object.values(AVATAR_TYPES))for(const ext of exts){try{fs.unlinkSync(path.join(dir,`${role}-${uid}${ext}`));removed=true;}catch{}}if(removed)await audit(u,'account.photo_remove',entity,uid);return json(res,200,{ok:true,photo:false});}
 fail(405,'Method not allowed.');
}


// Idempotent scheduled employee offboarding. The database lock makes each due exit atomic.
async function processEmployeeOffboarding(){
 const conn=await db().getConnection();
 try{
  const [due]=await conn.execute("SELECT id,employee_id,manager_id,approved_last_working_day FROM employee_exit_requests WHERE status='Approved' AND approved_last_working_day<CURDATE() AND offboarded_at IS NULL ORDER BY id LIMIT 25");
  for(const item of due){
   await conn.beginTransaction();
   try{
    const [locked]=await conn.execute("SELECT * FROM employee_exit_requests WHERE id=? AND status='Approved' AND approved_last_working_day<CURDATE() AND offboarded_at IS NULL FOR UPDATE",[item.id]);
    if(!locked.length){await conn.commit();continue;}
    const exit=locked[0];
    const [employeeRows]=await conn.execute('SELECT id,full_name,manager_id FROM employees WHERE id=? FOR UPDATE',[exit.employee_id]);
    const employee=employeeRows[0];
    if(!employee){await conn.execute("UPDATE employee_exit_requests SET status='Completed',offboarded_at=NOW() WHERE id=?",[exit.id]);await conn.commit();continue;}
    const managerId=Number(exit.manager_id||employee.manager_id||0);
    const [managerRows]=await conn.execute('SELECT id,full_name FROM employees WHERE id=? AND is_active=1 FOR UPDATE',[managerId]);
    if(!managerRows.length)throw new Error(`Cannot offboard employee ${employee.id}: reporting manager ${managerId} is not active.`);
    const manager=managerRows[0];
    const [apps]=await conn.execute("SELECT id,reference_number,customer_id,assigned_employee_id,status FROM applications WHERE assigned_employee_id=? AND status NOT IN ('Approved','Disbursed','Rejected','Withdrawn','Closed') FOR UPDATE",[employee.id]);
    for(const app of apps){
     await conn.execute('UPDATE applications SET assigned_employee_id=? WHERE id=?',[manager.id,app.id]);
     await conn.execute("INSERT INTO application_assignment_history(application_id,previous_employee_id,new_employee_id,changed_by,changed_by_type,reason) VALUES(?,?,?,NULL,'system',?)",[app.id,employee.id,manager.id,`Employee offboarding: ${employee.full_name}; automatic transfer to reporting manager.`]);
     await conn.execute("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,old_value,new_value,note,visibility) VALUES(?,NULL,'system','assigned',?,?,?,'internal')",[app.id,String(employee.id),String(manager.id),`Automatically reassigned to ${manager.full_name} due to ${employee.full_name}'s approved exit.`]);
     await notifyCustomer(conn,app.customer_id,app.id,'application.assigned',`Your application ${app.reference_number||app.id} continues with a new advisor. The application and its history remain unchanged.`);
    }
    await conn.execute('UPDATE employees SET manager_id=? WHERE manager_id=? AND is_active=1',[manager.id,employee.id]);
    await conn.execute('UPDATE employees SET is_active=0 WHERE id=?',[employee.id]);
    await conn.execute('DELETE FROM auth_sessions WHERE user_type IN (\'employee\',\'admin\') AND user_id=?',[employee.id]);
    await conn.execute("INSERT INTO employee_notifications(employee_id,event_key,detail) VALUES(?, 'employee.offboarding.transfers', ?)",[manager.id,`${apps.length} open application(s) from ${employee.full_name} were automatically transferred to you. Review and redistribute them as needed.`]);
    await conn.execute("UPDATE employee_exit_requests SET status='Completed',offboarded_at=NOW() WHERE id=?",[exit.id]);
    await conn.commit();
   }catch(e){await conn.rollback();logger.error('employee.offboarding.failed',{exitRequestId:item.id,error:e.message});}
  }
  // Remove credential material 24 hours after the last working day; retain employee and audit rows.
  const [cleanup]=await conn.execute("SELECT id,employee_id FROM employee_exit_requests WHERE status='Completed' AND approved_last_working_day IS NOT NULL AND DATE_ADD(approved_last_working_day,INTERVAL 2 DAY)<=NOW() AND credentials_cleaned_at IS NULL LIMIT 50");
  for(const item of cleanup){
   await conn.beginTransaction();
   try{
    const [locked]=await conn.execute("SELECT id,employee_id FROM employee_exit_requests WHERE id=? AND credentials_cleaned_at IS NULL FOR UPDATE",[item.id]);
    if(!locked.length){await conn.commit();continue;}
    const replacement=`disabled$${crypto.randomBytes(48).toString('hex')}`;
    await conn.execute("UPDATE employees SET password_hash=?,email=CONCAT('former-',id,'@inactive.invalid'),phone=RIGHT(CONCAT('0000000000',id),20),must_change_password=1 WHERE id=?",[replacement,item.employee_id]);
    await conn.execute("DELETE FROM auth_sessions WHERE user_id=? AND user_type IN ('employee','admin')",[item.employee_id]);
    await conn.execute('UPDATE employee_exit_requests SET credentials_cleaned_at=NOW() WHERE id=?',[item.id]);
    await conn.commit();
   }catch(e){await conn.rollback();logger.error('employee.credentials.cleanup.failed',{exitRequestId:item.id,error:e.message});}
  }
 }finally{conn.release();}
}

async function handle(req,res,url){
 const route=url.pathname, requestId=logger.requestId(req), startedAt=Date.now();
 let action='';
 try {
  if(route==='/api/auth'||route==='/api/portal') {
   const queryAction=url.searchParams.get('action');
   action=queryAction||'';
  }
  logger.debug('node_api.handler.started',{requestId,method:req.method,route,action:action||undefined});
  let handled=false;
  if(route==='/api/auth') handled=await auth(req,res);
  else if(route==='/api/me') handled=await me(req,res);
  else if(route==='/api/portal') handled=await portal(req,res,url);
  else if(route==='/api/documents') handled=await documents(req,res,url);
  else if(route==='/api/employee-hr-documents') handled=await employeeHrDocuments(req,res,url);
  else if(route==='/api/profile-photo') handled=await profilePhoto(req,res);
  else if(route==='/api/health/database'){await db().query('SELECT 1');handled=json(res,200,{ok:true,database:true});}
  else return false;
  logger.debug('node_api.handler.completed',{requestId,method:req.method,route,action:action||undefined,durationMs:Date.now()-startedAt});
  return handled===undefined?true:handled;
 } catch(e) {
  logger.error('node_api.handler.failed',{requestId,method:req.method,route,action:action||undefined,code:e.code,status:e.status,message:e.message,stack:e.stack,durationMs:Date.now()-startedAt});
  if(!res.headersSent)json(res,e.status||(e.code==='DATABASE_NOT_CONFIGURED'?503:e.code==='ER_DUP_ENTRY'?409:500),{ok:false,error:e.status?e.message:e.code==='DATABASE_NOT_CONFIGURED'?'Database is not configured. Please check the GoDaddy DB_* environment variables.':'The service could not complete your request. Please try again later.',requestId});
  return true;
 }
}
module.exports={handle,passwordHash,db,submitApplication,multipart,validateUploadedFile,processEmployeeOffboarding};
