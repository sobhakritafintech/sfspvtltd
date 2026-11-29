<?php
require_once __DIR__.'/common.php';
if($_SERVER['REQUEST_METHOD']!=='POST')sfs_json(405,['ok'=>false,'error'=>'Method not allowed.']);
$in=sfs_input();$action=(string)($in['action']??'');
try{$db=sfs_db();sfs_session();
 if($action==='register'){
  $name=trim((string)($in['name']??''));$phone=preg_replace('/\D+/','',(string)($in['phone']??''));$email=strtolower(trim((string)($in['email']??'')));$pass=(string)($in['password']??'');
  if(strlen($name)<2||strlen($name)>120)sfs_json(422,['ok'=>false,'error'=>'Enter your full name.']);
  if(strlen($phone)<10||strlen($phone)>15)sfs_json(422,['ok'=>false,'error'=>'Enter a valid mobile number.']);
  if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL))sfs_json(422,['ok'=>false,'error'=>'Enter a valid email address.']);
  if(strlen($pass)<10)sfs_json(422,['ok'=>false,'error'=>'Use a password with at least 10 characters.']);
  try{$q=$db->prepare('INSERT INTO customers(full_name,email,phone,password_hash) VALUES(?,?,?,?)');$q->execute([$name,$email?:null,$phone,password_hash($pass,PASSWORD_DEFAULT)]);}catch(PDOException $e){if((string)$e->getCode()==='23000')sfs_json(409,['ok'=>false,'error'=>'An account already exists with this mobile number or email. Please sign in.']);throw $e;}
  $id=(int)$db->lastInsertId();$_SESSION=[];session_regenerate_id(true);$_SESSION['account_type']='customer';$_SESSION['customer_account_id']=$id;
  sfs_audit($id,'account.register','customer',$id,['role'=>'customer','_actor_type'=>'customer']);
  sfs_json(201,['ok'=>true,'user'=>['id'=>$id,'full_name'=>$name,'email'=>$email,'phone'=>$phone,'role'=>'customer'],'redirect'=>'/portal/customer.html']);
 }
 if($action==='login'){
  $accountType=(string)($in['accountType']??'customer');if(!in_array($accountType,['customer','employee'],true))sfs_json(422,['ok'=>false,'error'=>'Choose customer or employee/admin sign-in.']);
  $identity=trim((string)($in['identity']??''));$pass=(string)($in['password']??'');if($identity===''||$pass==='')sfs_json(422,['ok'=>false,'error'=>'Enter your mobile/email and password.']);$phone=preg_replace('/\D+/','',$identity);
  if($accountType==='customer'){$q=$db->prepare('SELECT id,full_name,email,phone,password_hash,is_active FROM customers WHERE email=? OR phone=? LIMIT 1');$q->execute([strtolower($identity),$phone]);$u=$q->fetch();$role='customer';}
  else{$q=$db->prepare('SELECT id,full_name,email,phone,password_hash,role,is_active,must_change_password FROM employees WHERE email=? OR phone=? LIMIT 1');$q->execute([strtolower($identity),$phone]);$u=$q->fetch();$role=$u['role']??'';}
  if(!$u||!(int)$u['is_active']||!password_verify($pass,$u['password_hash']))sfs_json(401,['ok'=>false,'error'=>'The sign-in details are incorrect or the account is inactive.']);
  $_SESSION=[];session_regenerate_id(true);$_SESSION['account_type']=$role;if($role==='customer')$_SESSION['customer_account_id']=(int)$u['id'];else $_SESSION['employee_account_id']=(int)$u['id'];
  $table=$role==='customer'?'customers':'employees';$db->prepare("UPDATE {$table} SET last_login_at=NOW() WHERE id=?")->execute([(int)$u['id']]);
  sfs_audit((int)$u['id'],'account.login',$role,(int)$u['id'],['_actor_type'=>$role]);
  $dest=['customer'=>'/portal/customer.html','employee'=>'/portal/employee.html','admin'=>'/portal/admin.html'][$role];
  sfs_json(200,['ok'=>true,'user'=>['id'=>(int)$u['id'],'name'=>$u['full_name'],'email'=>$u['email'],'phone'=>$u['phone'],'role'=>$role,'must_change_password'=>(bool)($u['must_change_password']??false)],'redirect'=>$dest]);
 }
 if($action==='change-password'){
  $u=sfs_require_user();$old=(string)($in['currentPassword']??'');$new=(string)($in['newPassword']??'');if(strlen($new)<12)sfs_json(422,['ok'=>false,'error'=>'Use a new password with at least 12 characters.']);
  $table=$u['role']==='customer'?'customers':'employees';$q=$db->prepare("SELECT password_hash FROM {$table} WHERE id=?");$q->execute([(int)$u['id']]);$row=$q->fetch();if(!$row||!password_verify($old,$row['password_hash']))sfs_json(401,['ok'=>false,'error'=>'Current password is incorrect.']);
  $db->prepare("UPDATE {$table} SET password_hash=?".($table==='employees'?',must_change_password=0':'')." WHERE id=?")->execute([password_hash($new,PASSWORD_DEFAULT),(int)$u['id']]);sfs_audit((int)$u['id'],'account.password_change',$table,(int)$u['id'],['_actor_type'=>$u['role']]);sfs_json(200,['ok'=>true,'message'=>'Password updated.']);
 }
 if($action==='logout'){
  $u=sfs_user();if($u)sfs_audit((int)$u['id'],'account.logout',$u['role'],(int)$u['id'],['_actor_type'=>$u['role']]);$_SESSION=[];if(ini_get('session.use_cookies')){$p=session_get_cookie_params();setcookie(session_name(),'', ['expires'=>time()-42000,'path'=>$p['path']??'/','domain'=>$p['domain']??'','secure'=>(bool)($p['secure']??false),'httponly'=>(bool)($p['httponly']??true),'samesite'=>'Lax']);}session_destroy();sfs_json(200,['ok'=>true]);
 }
 sfs_json(400,['ok'=>false,'error'=>'Unknown authentication action.']);
}catch(Throwable $e){sfs_error($e,'SFS authentication failed');}
