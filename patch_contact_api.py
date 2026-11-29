from pathlib import Path
p=Path('/mnt/data/loan_redesign/contact.html'); s=p.read_text()
s=s.replace('<span class="eyebrow">Visit the office</span>\n        <h2 class="display-md">Chittoor, Andhra Pradesh</h2>', '<span class="eyebrow">Corporate office</span>\n        <h2 class="display-md">Chittoor, Andhra Pradesh</h2>')
anchor='\n  <section class="section section-cream" id="grievance">'
branches='''
  <section class="section section-cream" id="branches" aria-labelledby="branchesTitle">
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">Our locations</span>
        <h2 class="display-md" id="branchesTitle">Our branches</h2>
        <p class="lead">Connect with your nearest Sobhakrita branch and its branch manager.</p>
      </div>
      <div class="branches-table-wrap" role="region" aria-label="Branch contact details" tabindex="0">
        <table class="branches-table">
          <thead><tr><th scope="col">Branch name</th><th scope="col">Address</th><th scope="col">Branch manager &amp; contact</th></tr></thead>
          <tbody id="publicBranchesBody"><tr><td colspan="3" class="branches-loading">Loading branch details…</td></tr></tbody>
        </table>
      </div>
      <p class="branches-status" id="publicBranchesStatus" role="status" aria-live="polite"></p>
    </div>
  </section>
'''
if anchor not in s: raise Exception('anchor missing')
s=s.replace(anchor,'\n'+branches+anchor)
s=s.replace('</head>', '''<style>
.branches-table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:18px;background:#fff;box-shadow:0 12px 35px rgba(20,40,65,.06)}
.branches-table{width:100%;border-collapse:collapse;min-width:680px;text-align:left}
.branches-table th{background:#102b43;color:#fff;padding:16px 18px;font-size:.88rem;font-weight:700}
.branches-table td{padding:17px 18px;border-top:1px solid var(--line);vertical-align:top;color:var(--ink);font-size:.92rem;line-height:1.55}
.branches-table tbody tr:hover{background:#fbf7f0}
.branches-table td strong{display:block;margin-bottom:3px}
.branches-table td a{color:var(--navy);text-decoration:underline;text-underline-offset:3px}
.branches-loading,.branches-empty{color:var(--muted);text-align:center!important;padding:26px!important}
.branches-status{min-height:1.2em;color:var(--muted);font-size:.82rem;margin-top:10px}
</style>
</head>''')
script='''<script>
(() => {
 const body=document.getElementById('publicBranchesBody'); if(!body)return;
 const cell=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt||'—';return el;};
 fetch('/api/public/branches',{headers:{'Accept':'application/json'}}).then(r=>{if(!r.ok)throw new Error('Could not load branches');return r.json();}).then(data=>{
  body.replaceChildren(); const rows=Array.isArray(data.branches)?data.branches:[];
  if(!rows.length){const tr=document.createElement('tr'),td=cell('td','No active branches are currently listed.');td.colSpan=3;td.className='branches-empty';tr.append(td);body.append(tr);return;}
  rows.forEach(branch=>{const tr=document.createElement('tr'),name=cell('td',branch.name),address=cell('td',branch.address),contact=document.createElement('td');
   const manager=cell('strong',branch.manager_name||'Branch manager not assigned');contact.append(manager);
   if(branch.manager_email){const a=cell('a',branch.manager_email);a.href='mailto:'+branch.manager_email;contact.append(a);}
   if(branch.manager_phone){const a=cell('a',branch.manager_phone);a.href='tel:'+branch.manager_phone;if(branch.manager_email)contact.append(document.createElement('br'));contact.append(a);}
   tr.append(name,address,contact);body.append(tr);
  });
 }).catch(()=>{body.replaceChildren();const tr=document.createElement('tr'),td=cell('td','Branch details are temporarily unavailable. Please contact our corporate office.');td.colSpan=3;td.className='branches-empty';tr.append(td);body.append(tr);});
})();
</script>
'''
s=s.replace('<script src="assets/js/main.js',script+'\n<script src="assets/js/main.js')
p.write_text(s)

p=Path('/mnt/data/loan_redesign/node-api.js'); s=p.read_text()
marker='async function handle(req,res,url){'
fn='''async function publicBranches(req,res){
 if(req.method!=='GET')return json(res,405,{ok:false,error:'Method not allowed.'});
 const [branches]=await db().execute(`SELECT br.name,br.address,e.full_name AS manager_name,e.email AS manager_email,e.phone AS manager_phone
  FROM organization_branches br
  LEFT JOIN employees e ON e.id=br.branch_manager_id
  WHERE br.is_active=1
  ORDER BY br.branch_number ASC,br.name ASC`);
 return json(res,200,{ok:true,branches});
}

'''
if marker not in s: raise Exception('handle marker missing')
s=s.replace(marker,fn+marker)
old="  else if(route==='/api/careers') handled=await publicCareers(req,res,url);"
new=old+"\n  else if(route==='/api/public/branches') handled=await publicBranches(req,res);"
if old not in s: raise Exception('route marker missing')
s=s.replace(old,new)
p.write_text(s)
