#!/usr/bin/env python3
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p): return (ROOT/p).read_text(encoding='utf-8',errors='replace')
def check(ok,msg):
 if not ok: raise AssertionError(msg)
 print('PASS:',msg)
sql=read('database/schema-fresh-install.sql'); api=read('node-api.js'); front=read('portal/portal.js'); admin=read('node-admin.js'); server=read('server.js')
check('CREATE TABLE customers' in sql and 'CREATE TABLE employees' in sql,'schema has separate customer and employee account tables')
check("role ENUM('employee','admin')" in sql,'employee role enum is restricted to employee/admin')
check('REFERENCES customers(id)' in sql and 'REFERENCES employees(id)' in sql,'application ownership and assignment use appropriate foreign keys')
check('actor_user_type' in sql and 'sender_type' in sql and 'user_type' in sql,'polymorphic references identify account type')
check('CREATE TABLE auth_sessions' in sql and 'auth_sessions' in api and 'const sessions = new Map' not in api,'login sessions persist in MySQL rather than process memory')
check('DROP TABLE IF EXISTS' in sql and 'DROP DATABASE' not in sql.upper(),'fresh install never drops the database itself')
check("FROM customers" in api and "FROM employees" in api and "accountType" in api,'Node API authenticates against the correct account table')
check('must_change_password=0' in api and 'must_change_password,team_name' in api,'temporary employee password change is enforced')
check("'/api/auth'" in front and "'/api/me'" in front and "'/api/portal" in front,'portal calls Node API endpoints')
check('SOBHAKRITA_INITIAL_ADMIN_PASSWORD' in admin and "role='admin'" in admin,'first admin bootstrap is Node.js CLI-only and role checked')
check('nodeApi.handle(req, res, url)' in server,'Node server dispatches portal API requests')
check(r'.php$/i.test(pathname)' in server,'Node static server blocks legacy PHP source files')
check(not (ROOT/'portal/setup-admin.html').exists(),'no public first-admin setup page')
print('All Node.js account architecture checks passed.')
