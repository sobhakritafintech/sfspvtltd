const fs = require("fs");
const vm = require("vm");
const path = require("path");
const source = fs.readFileSync(path.join(__dirname, "..", "integrations", "google-apps-script.gs"), "utf8");
const sheets = {};
class Sheet {
  constructor(name) { this.name=name; this.rows=[]; }
  getLastRow(){ return this.rows.length; }
  getLastColumn(){ return this.rows.length ? this.rows[0].length : 0; }
  getRange(r,c,nr,nc) {
    const self=this;
    return {
      getValues(){ const out=[]; for(let i=0;i<nr;i++){ const row=self.rows[r-1+i]||[]; out.push(Array.from({length:nc},(_,j)=>row[c-1+j]===undefined?"":row[c-1+j])); } return out; },
      getDisplayValues(){ return this.getValues().map(row=>row.map(String)); },
      setValues(values){ values.forEach((row,i)=>{ while(self.rows.length<r+i) self.rows.push([]); const target=self.rows[r-1+i]; row.forEach((v,j)=>target[c-1+j]=v); }); },
      setValue(value){ while(self.rows.length<r) self.rows.push([]); self.rows[r-1][c-1]=value; },
      createTextFinder(needle) {
        let exact=false;
        return { matchEntireCell(){ exact=true; return this; }, findNext(){
          for(let rr=r-1;rr<Math.min(self.rows.length,r-1+nr);rr++) for(let cc=c-1;cc<c-1+nc;cc++){
            if(exact ? String((self.rows[rr]||[])[cc]||"")===String(needle) : String((self.rows[rr]||[])[cc]||"").includes(String(needle))) return {getRow:()=>rr+1};
          } return null;
        }};
      }
    };
  }
  getDataRange(){ return this.getRange(1,1,Math.max(1,this.rows.length),Math.max(1,this.getLastColumn())); }
  appendRow(row){ this.rows.push(row.slice()); }
}
const spreadsheet = {
  getSheetByName(name){ return sheets[name]||null; },
  insertSheet(name){ return (sheets[name]=new Sheet(name)); }
};
const context = {
  console,
  SpreadsheetApp: {openById:()=>spreadsheet,flush:()=>{}},
  PropertiesService: {getScriptProperties:()=>({getProperty:(k)=>({SPREADSHEET_ID:"test-sheet",API_SHARED_SECRET:"test-secret"})[k]||""})},
  LockService: {getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},
  Session: {getScriptTimeZone:()=>"Asia/Kolkata"},
  Utilities: {formatDate:(d,tz,fmt)=>fmt==="yyyy"?String(d.getFullYear()):d.toISOString()},
  ContentService: {createTextOutput:(s)=>({setMimeType:()=>s}),MimeType:{JSON:"application/json"}},
  PropertiesService: {getScriptProperties:()=>({getProperty:(k)=>({SPREADSHEET_ID:"test-sheet",API_SHARED_SECRET:"test-secret"})[k]||""})}
};
vm.createContext(context);
vm.runInContext(source,context);
const fields = {name:"Test Applicant",phone:"9876543210",email:"test@example.com",city:"Chittoor",loan_type:"Personal Loan",loan_amount:"500000",employment:"Salaried",consent:"on"};
const a = context.submitRecord({type:"loan",formType:"application",requestId:"req-1",page:"enquiry.html",fields});
const b = context.submitRecord({type:"loan",formType:"application",requestId:"req-2",page:"enquiry.html",fields});
if (!a.persisted || !/^SFSL\d{8}$/.test(a.applicationNumber)) throw new Error("Loan reference/persistence failed");
if (!b.persisted || a.applicationNumber===b.applicationNumber) throw new Error("Unique loan reference failed");
const i = context.submitRecord({type:"insurance",formType:"insuranceApplication",requestId:"req-3",page:"insurance-enquiry.html",fields:{name:"Test Applicant",phone:"9876543210",city:"Chittoor",insurance_type:"Health Insurance",consent:"on"}});
if (!/^SFSI\d{8}$/.test(i.applicationNumber)) throw new Error("Insurance reference failed");
const dup = context.submitRecord({type:"loan",formType:"application",requestId:"req-2",page:"enquiry.html",fields});
if (!dup.duplicate || dup.applicationNumber!==b.applicationNumber) throw new Error("Idempotent duplicate protection failed");
const found = context.lookupStatus({applicationNumber:a.applicationNumber,phone:"9876543210"});
const mismatch = context.lookupStatus({applicationNumber:a.applicationNumber,phone:"9876500000"});
if (!found.found || found.status!=="Received") throw new Error("Valid status lookup failed");
if (mismatch.found) throw new Error("Mismatched phone must not reveal status");
console.log("PASS: loan/insurance reference formats and separation");
console.log("PASS: sequential unique references and duplicate request idempotency");
console.log("PASS: matching phone status lookup and mismatched phone rejection");
