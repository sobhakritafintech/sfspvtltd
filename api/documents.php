<?php
require_once __DIR__.'/common.php';

function sfs_validate_document_upload(array $f): array {
 if(!isset($f['error'])||$f['error']!==UPLOAD_ERR_OK)sfs_json(422,['ok'=>false,'error'=>'The upload failed. Please try again.']);
 if($f['size']<1||$f['size']>8*1024*1024)sfs_json(413,['ok'=>false,'error'=>'Files must be 8 MB or smaller.']);
 $finfo=new finfo(FILEINFO_MIME_TYPE);$mime=$finfo->file($f['tmp_name']);
 $allowed=['application/pdf'=>'pdf','image/jpeg'=>'jpg','image/png'=>'png'];
 if(!isset($allowed[$mime]))sfs_json(422,['ok'=>false,'error'=>'Only PDF, JPG and PNG files are accepted.']);
 $originalName=basename((string)$f['name']);$ext=strtolower(pathinfo($originalName,PATHINFO_EXTENSION));
 if(!in_array($ext,['pdf','jpg','jpeg','png'],true)||($mime==='application/pdf'&&$ext!=='pdf')||($mime==='image/jpeg'&&!in_array($ext,['jpg','jpeg'],true))||($mime==='image/png'&&$ext!=='png'))sfs_json(422,['ok'=>false,'error'=>'The file extension does not match an allowed document type.']);
 return [$mime,$allowed[$mime],substr($originalName,0,255)];
}
function sfs_store_document(array $f,string $mime,string $extension,string $originalName): string {
 $cfg=sfs_config();$dir=(string)($cfg['upload_dir']??dirname(__DIR__).'/private-storage');
 if(!is_dir($dir)&&!mkdir($dir,0700,true))sfs_json(500,['ok'=>false,'error'=>'Private document storage is unavailable.']);
 $stored=bin2hex(random_bytes(24)).'.'.$extension;
 if(!move_uploaded_file($f['tmp_name'],$dir.'/'.$stored))sfs_json(500,['ok'=>false,'error'=>'Could not store the document securely.']);
 return $stored;
}
try{
 $u=sfs_require_user();$db=sfs_db();$uid=(int)$u['id'];$role=$u['role'];
 if($_SERVER['REQUEST_METHOD']==='POST'){
  if($role!=='customer'&&($_POST['action']??'')==='library')sfs_json(403,['ok'=>false,'error'=>'Customer access required.']);
  if(empty($_FILES['document']))sfs_json(422,['ok'=>false,'error'=>'Choose a document to upload.']);
  $f=$_FILES['document'];[$mime,$extension,$originalName]=sfs_validate_document_upload($f);
  if(($_POST['action']??'')==='library'){
   $category=trim((string)($_POST['category']??''));$name=trim((string)($_POST['documentName']??''));
   if($category===''||strlen($category)>80||$name===''||strlen($name)>160)sfs_json(422,['ok'=>false,'error'=>'Enter a document category and name.']);
   $stored=sfs_store_document($f,$mime,$extension,$originalName);
   $db->prepare('INSERT INTO documents(request_id,customer_id,category,uploaded_by,uploaded_by_type,original_name,stored_name,storage_path,mime_type,size_bytes) VALUES(NULL,?,?,?,\'customer\',?,?,?,?,?)')->execute([$uid,$category,$uid,$originalName,$stored,$stored,$mime,(int)$f['size']]);
   sfs_audit($uid,'document.library_upload','document',(int)$db->lastInsertId(),['category'=>$category]);
   sfs_json(201,['ok'=>true,'message'=>'Document added to your library.']);
  }
  $requestId=(int)($_POST['requestId']??0);if(!$requestId)sfs_json(422,['ok'=>false,'error'=>'Choose a valid document request.']);
  $q=$db->prepare('SELECT r.*,a.customer_id,a.assigned_employee_id,a.id AS app_id FROM document_requests r JOIN applications a ON a.id=r.application_id WHERE r.id=?');$q->execute([$requestId]);$r=$q->fetch();
  if(!$r)sfs_json(404,['ok'=>false,'error'=>'Document request not found.']);
  if($role==='customer'&&(int)$r['customer_id']!==$uid)sfs_json(404,['ok'=>false,'error'=>'Document request not found.']);
  if($role==='employee'&&(int)$r['assigned_employee_id']!==$uid)sfs_json(403,['ok'=>false,'error'=>'This application is not assigned to you.']);
  if($r['status']==='Accepted')sfs_json(409,['ok'=>false,'error'=>'This document has already been accepted.']);
  $stored=sfs_store_document($f,$mime,$extension,$originalName);
  $db->prepare('INSERT INTO documents(request_id,uploaded_by,uploaded_by_type,original_name,stored_name,storage_path,mime_type,size_bytes) VALUES(?,?,?,?,?,?,?,?)')->execute([$requestId,$uid,$role,$originalName,$stored,$stored,$mime,(int)$f['size']]);
  $db->prepare("UPDATE document_requests SET status='Uploaded',review_note=NULL WHERE id=?")->execute([$requestId]);
  $db->prepare("INSERT INTO application_history(application_id,actor_user_id,actor_user_type,event_type,new_value,note) VALUES(?,?,?, 'document_uploaded',?,?)")->execute([(int)$r['app_id'],$uid,$role,$originalName,'Customer uploaded a requested document.']);
  sfs_audit($uid,'document.upload','document',$requestId,['applicationId'=>(int)$r['app_id']]);
  sfs_json(201,['ok'=>true,'message'=>'Document uploaded successfully.']);
 }
 if($_SERVER['REQUEST_METHOD']==='GET'){
  $id=(int)($_GET['id']??0);
  $q=$db->prepare('SELECT d.*,r.application_id,a.customer_id AS application_customer_id,a.assigned_employee_id FROM documents d LEFT JOIN document_requests r ON r.id=d.request_id LEFT JOIN applications a ON a.id=r.application_id WHERE d.id=?');$q->execute([$id]);$d=$q->fetch();
  if(!$d)sfs_json(404,['ok'=>false,'error'=>'Document not found.']);
  if($role==='customer'&&(int)($d['customer_id']??0)!==$uid&&(int)($d['application_customer_id']??0)!==$uid)sfs_json(404,['ok'=>false,'error'=>'Document not found.']);
  
  if($role==='employee'&&(int)($d['assigned_employee_id']??0)!==$uid)sfs_json(403,['ok'=>false,'error'=>'This application is not assigned to you.']);
  $cfg=sfs_config();$path=rtrim((string)($cfg['upload_dir']??dirname(__DIR__).'/private-storage'),'/\\\\').'/'.$d['stored_name'];
  if(!is_file($path))sfs_json(404,['ok'=>false,'error'=>'Stored document is unavailable.']);
  sfs_audit($uid,'document.download','document',$id);header('Content-Type: '.$d['mime_type']);header('Content-Length: '.filesize($path));
  header('Content-Disposition: attachment; filename="'.str_replace('"','',preg_replace('/[\\r\\n"\\\\]/','_',basename($d['original_name']))).'"');
  header('X-Content-Type-Options: nosniff');header('Cache-Control: no-store');readfile($path);exit;
 }
 sfs_json(405,['ok'=>false,'error'=>'Method not allowed.']);
}catch(Throwable $e){sfs_error($e,'SFS document API failed');}
