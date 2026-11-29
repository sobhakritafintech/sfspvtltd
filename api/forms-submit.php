<?php
require_once __DIR__ . '/common.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') sfs_json(405,['ok'=>false,'error'=>'Method not allowed.']);
$input=sfs_input(8*1024*1024); if(!is_array($input['fields']??null)) sfs_json(400,['ok'=>false,'error'=>'Invalid form submission.']);
$type=strtolower(trim((string)($input['type']??''))); $formType=trim((string)($input['formType']??''));
if(!in_array($type,['loan','insurance','other'],true)) sfs_json(422,['ok'=>false,'error'=>'A valid submission type is required.']);
if(($formType==='application'&&$type!=='loan')||($formType==='insuranceApplication'&&$type!=='insurance')) sfs_json(422,['ok'=>false,'error'=>'Submission type does not match the form.']);
$f=$input['fields']; $pick=static function(array $keys) use($f): string { foreach($keys as $k) if(isset($f[$k])&&is_scalar($f[$k])&&trim((string)$f[$k])!=='') return trim((string)$f[$k]); return ''; };
$name=substr($pick(['name','fullName','customerName','applicantName']),0,120); $phone=preg_replace('/\D+/','',$pick(['phone','mobile','mobileNumber','contactNumber'])); $email=substr($pick(['email','emailAddress']),0,190);
if($name===''||strlen($phone)<10||strlen($phone)>15) sfs_json(422,['ok'=>false,'error'=>'Please provide a name and valid mobile number.']);
try {
 $db=sfs_db(); $db->beginTransaction(); $isApp=in_array($formType,['application','insuranceApplication'],true) || !empty($input['isApplication']);
 if($isApp && in_array($type,['loan','insurance'],true)) {
   $u=sfs_user(); if(!$u || $u['role']!=='customer') sfs_json(401,['ok'=>false,'code'=>'LOGIN_REQUIRED','error'=>'Please sign in or create a customer account at /portal/login.html before submitting an application. This lets you securely track the application in your customer portal.']); $stmt=$db->prepare('INSERT INTO applications(application_type,customer_id,product_name,customer_name,phone,email,payload_json,status) VALUES(?,?,?,?,?,?,?,\'Submitted\')');
   $product=substr($pick(['product','loanType','insuranceType','service','loanPurpose']),0,160);
   $stmt->execute([$type,$u['id'],$product,$name,$phone,$email?:null,json_encode($f,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE)]); $id=(int)$db->lastInsertId(); $ref=sfs_reference($type,$id); $db->prepare('UPDATE applications SET reference_number=? WHERE id=?')->execute([$ref,$id]);
   $db->prepare("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note) VALUES(?,?,?,'submitted','Submitted',?)")->execute([$id,(int)$u['id'],'customer','Application submitted through the public website.']);
   if($u&&$u['role']==='customer') sfs_audit((int)$u['id'],'application.submit','application',$id,['reference'=>$ref]);
   $db->commit(); sfs_json(200,['ok'=>true,'persisted'=>true,'applicationNumber'=>$ref,'status'=>'Submitted','message'=>'Your application has been submitted. Please keep your application reference number. Details and updates will be sent to your registered mobile number when notification service is configured.']);
 }
 // General enquiries are stored as tracked queries only for authenticated customers; public enquiries remain in the submissions table.
 $q=$db->prepare('INSERT INTO website_submissions(submission_type,customer_name,phone,email,payload_json) VALUES(?,?,?,?,?)'); $q->execute([$type,$name,$phone,$email?:null,json_encode($f,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE)]); $db->commit(); sfs_json(200,['ok'=>true,'persisted'=>true,'message'=>'Your request has been submitted successfully. Our team will contact you.']);
} catch(Throwable $e) { if(isset($db)&&$db instanceof PDO&&$db->inTransaction())$db->rollBack(); sfs_error($e,'SFS database submission failed'); }
