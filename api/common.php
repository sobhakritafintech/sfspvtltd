<?php
declare(strict_types=1);
function sfs_config(): array {
  static $cfg=null; if($cfg!==null)return $cfg;
  $override=getenv('SOBHAKRITA_PRIVATE_CONFIG');
  $outside=dirname(__DIR__,2).'/private-config.php';
  $file=(is_string($override)&&$override!==''&&is_file($override))?$override:(is_file($outside)?$outside:__DIR__.'/private-config.php');
  if(!is_file($file)) throw new RuntimeException('DATABASE_NOT_CONFIGURED');
  $cfg=require $file; if(!is_array($cfg))throw new RuntimeException('DATABASE_NOT_CONFIGURED');
  foreach(['DB_HOST'=>'db_host','DB_PORT'=>'db_port','DB_NAME'=>'db_name','DB_USER'=>'db_user','DB_PASSWORD'=>'db_password'] as $env=>$key){
    $v=getenv('SOBHAKRITA_'.$env); if($v!==false && $v!=='')$cfg[$key]=$v;
  }
  return $cfg;
}
function sfs_db(): PDO {
 static $pdo=null;if($pdo instanceof PDO)return $pdo;$c=sfs_config();
 foreach(['db_host','db_name','db_user','db_password'] as $k)if(!isset($c[$k])||$c[$k]==='')throw new RuntimeException('DATABASE_NOT_CONFIGURED');
 $port=(int)($c['db_port']??3306);if($port<1||$port>65535)throw new RuntimeException('DATABASE_NOT_CONFIGURED');
 $pdo=new PDO('mysql:host='.$c['db_host'].';port='.$port.';dbname='.$c['db_name'].';charset=utf8mb4',$c['db_user'],$c['db_password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
 return $pdo;
}
function sfs_session():void{
 if(session_status()===PHP_SESSION_ACTIVE)return;$c=[];try{$c=sfs_config();}catch(Throwable $e){}
 $https=(!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off')||((string)($_SERVER['HTTP_X_FORWARDED_PROTO']??'')==='https');
 session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>$https||!empty($c['session_secure']),'httponly'=>true,'samesite'=>'Lax']);
 ini_set('session.use_strict_mode','1');ini_set('session.use_only_cookies','1');session_start();
}
function sfs_json(int $status,array $body):never{http_response_code($status);header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');header('Referrer-Policy: same-origin');echo json_encode($body,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function sfs_input(int $limit=2*1024*1024):array{$raw=file_get_contents('php://input');if(strlen($raw)>$limit)sfs_json(413,['ok'=>false,'error'=>'Request is too large.']);$v=json_decode($raw?:'{}',true);if(!is_array($v))sfs_json(400,['ok'=>false,'error'=>'Invalid request.']);return $v;}
function sfs_user():?array{
 sfs_session();$db=sfs_db();
 if(!empty($_SESSION['customer_account_id'])&&!empty($_SESSION['account_type'])&&$_SESSION['account_type']==='customer'){
  $q=$db->prepare('SELECT id,full_name,email,phone,\'customer\' AS role,is_active FROM customers WHERE id=? AND is_active=1');$q->execute([(int)$_SESSION['customer_account_id']]);$u=$q->fetch();if($u)return $u;
 }
 if(!empty($_SESSION['employee_account_id'])&&in_array($_SESSION['account_type']??'', ['employee','admin'],true)){
  $q=$db->prepare('SELECT id,full_name,email,phone,role,is_active,must_change_password FROM employees WHERE id=? AND is_active=1');$q->execute([(int)$_SESSION['employee_account_id']]);$u=$q->fetch();if($u&&$u['role']===$_SESSION['account_type'])return $u;
 }
 return null;
}
function sfs_require_user(array $roles=[]):array{$u=sfs_user();if(!$u)sfs_json(401,['ok'=>false,'error'=>'Please sign in to continue.']);if($roles&&!in_array($u['role'],$roles,true))sfs_json(403,['ok'=>false,'error'=>'You do not have permission to perform this action.']);return $u;}
function sfs_account_type(?array $u=null):string{$u=$u??sfs_user();return $u?(string)$u['role']:'system';}
function sfs_audit(?int $actor,string $action,string $type,?int $id,array $details=[]):void{
 try{$u=sfs_user();$actorType=$actor===null?'system':($u&&((int)$u['id']===$actor)?(string)$u['role']:(string)($details['_actor_type']??'system'));unset($details['_actor_type']);$q=sfs_db()->prepare('INSERT INTO audit_logs(actor_user_id,actor_user_type,action,entity_type,entity_id,ip_address,details_json) VALUES(?,?,?,?,?,?,?)');$q->execute([$actor,$actorType,$action,$type,$id,substr((string)($_SERVER['REMOTE_ADDR']??''),0,45),json_encode($details,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE)]);}catch(Throwable $e){error_log('SFS audit write failed: '.$e->getMessage());}
}
function sfs_application_access(array $u,int $appId):array{$q=sfs_db()->prepare('SELECT * FROM applications WHERE id=?');$q->execute([$appId]);$a=$q->fetch();if(!$a)sfs_json(404,['ok'=>false,'error'=>'Application not found.']);if($u['role']==='customer'&&(int)$a['customer_id']!==(int)$u['id'])sfs_json(404,['ok'=>false,'error'=>'Application not found.']);if($u['role']==='employee'&&(int)$a['assigned_employee_id']!==(int)$u['id'])sfs_json(403,['ok'=>false,'error'=>'This application is not assigned to you.']);return $a;}
function sfs_reference(string $type,int $id):string{return ($type==='loan'?'SFSL':'SFSI').date('Y').str_pad((string)$id,6,'0',STR_PAD_LEFT);}
function sfs_error(Throwable $e,string $label='SFS API'):never{error_log($label.': '.$e->getMessage());$not=$e->getMessage()==='DATABASE_NOT_CONFIGURED';sfs_json($not?503:500,['ok'=>false,'error'=>$not?'Database is not configured yet. Please contact the site administrator.':'The service could not complete your request. Please try again later.']);}
