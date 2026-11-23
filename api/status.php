<?php
require_once __DIR__ . '/common.php';
if($_SERVER['REQUEST_METHOD']!=='POST')sfs_json(405,['ok'=>false,'error'=>'Method not allowed.']);
$input=sfs_input(); $ref=strtoupper(trim((string)($input['applicationNumber']??''))); $phone=preg_replace('/\D+/','',(string)($input['phone']??''));
if(!preg_match('/^(SFSL|SFSI)\d{8,}$/',$ref))sfs_json(422,['ok'=>false,'error'=>'Please enter a valid application reference number.']); if(strlen($phone)<10||strlen($phone)>15)sfs_json(422,['ok'=>false,'error'=>'Please enter the registered mobile number.']);
try{$q=sfs_db()->prepare('SELECT reference_number,application_type,status,updated_at FROM applications WHERE reference_number=? AND phone=?');$q->execute([$ref,$phone]);$a=$q->fetch();if(!$a)sfs_json(404,['ok'=>false,'error'=>'I could not verify that reference and mobile number. Please check both details.']);sfs_json(200,['ok'=>true,'found'=>true,'applicationType'=>$a['application_type'],'applicationNumber'=>$a['reference_number'],'status'=>$a['status'],'updatedAt'=>$a['updated_at']]);}catch(Throwable $e){sfs_error($e,'SFS status lookup failed');}
