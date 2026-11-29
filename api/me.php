<?php
require_once __DIR__.'/common.php';if($_SERVER['REQUEST_METHOD']!=='GET')sfs_json(405,['ok'=>false,'error'=>'Method not allowed.']);try{$u=sfs_user();if(!$u)sfs_json(401,['ok'=>false,'error'=>'Please sign in.']);sfs_json(200,['ok'=>true,'user'=>$u]);}catch(Throwable $e){sfs_error($e,'SFS session lookup failed');}
