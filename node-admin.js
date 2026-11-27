'use strict';
// Run only from a trusted terminal after setting DB_* variables and SOBHAKRITA_INITIAL_ADMIN_*.
const { db, passwordHash } = require('./node-api');
(async()=>{
  const password=process.env.SOBHAKRITA_INITIAL_ADMIN_PASSWORD;
  if(!password||password.length<12) throw new Error('Set SOBHAKRITA_INITIAL_ADMIN_PASSWORD to a temporary password of at least 12 characters.');
  const fullName=process.env.SOBHAKRITA_INITIAL_ADMIN_NAME||'';
  const email=(process.env.SOBHAKRITA_INITIAL_ADMIN_EMAIL||'').trim().toLowerCase();
  const phone=(process.env.SOBHAKRITA_INITIAL_ADMIN_PHONE||'').replace(/\D/g,'');
  if(fullName.trim().length<2||!/^\S+@\S+\.\S+$/.test(email)||phone.length<10||phone.length>15) throw new Error('Set SOBHAKRITA_INITIAL_ADMIN_NAME, SOBHAKRITA_INITIAL_ADMIN_EMAIL and SOBHAKRITA_INITIAL_ADMIN_PHONE to valid values.');
  const pool=db();let lock;
  try {
    const [lockRows]=await pool.query("SELECT GET_LOCK('sobhakrita_first_admin_bootstrap', 10) AS acquired");
    lock=Number(lockRows[0]?.acquired)===1;if(!lock)throw new Error('Could not obtain the first-admin setup lock. Retry once no other setup is running.');
    const [existing]=await pool.execute("SELECT id FROM employees WHERE role='admin' LIMIT 1");
    if(existing.length) throw new Error('An administrator already exists. Refusing to create another bootstrap administrator.');
    const hash=await passwordHash(password);
    const [result]=await pool.execute("INSERT INTO employees(full_name,email,phone,password_hash,role,is_active,must_change_password) VALUES(?,?,?,?,'admin',1,1)",[fullName.trim(),email,phone,hash]);
    console.log(`First administrator created successfully. Employee ID: ${result.insertId}. Sign in through /login.html and change the temporary password immediately.`);
  } finally {
    if(lock)try{await pool.query("SELECT RELEASE_LOCK('sobhakrita_first_admin_bootstrap')");}catch{}
    await pool.end();
  }
})().catch(e=>{console.error('First administrator setup failed:',e.message);process.exitCode=1;});
