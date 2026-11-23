<?php
declare(strict_types=1);
require_once __DIR__.'/common.php';
if(PHP_SAPI!=='cli'){http_response_code(404);exit("Not found\n");}
try {
 $db=sfs_db();
 if((int)$db->query("SELECT COUNT(*) FROM employees WHERE role='admin'")->fetchColumn()>0){fwrite(STDERR,"An administrator already exists; setup stopped.\n");exit(2);}
 fwrite(STDOUT,'Administrator full name: ');$name=trim((string)fgets(STDIN));
 fwrite(STDOUT,'Administrator email: ');$email=strtolower(trim((string)fgets(STDIN)));
 fwrite(STDOUT,'Administrator phone: ');$phone=preg_replace('/\\D+/','',(string)fgets(STDIN));
 $password=getenv('SOBHAKRITA_INITIAL_ADMIN_PASSWORD');
 if(!$password){fwrite(STDOUT,"Set SOBHAKRITA_INITIAL_ADMIN_PASSWORD in this terminal before running this script.\n");exit(2);}
 if(strlen($name)<2||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($phone)<10||strlen($phone)>15||strlen($password)<12){fwrite(STDERR,"Invalid details; password must be at least 12 characters.\n");exit(2);}
 $q=$db->prepare("INSERT INTO employees(full_name,email,phone,password_hash,role,is_active,must_change_password) VALUES(?,?,?,?, 'admin',1,1)");
 $q->execute([$name,$email,$phone,password_hash($password,PASSWORD_DEFAULT)]);
 fwrite(STDOUT,"First administrator created. Sign in and change the password. Remove SOBHAKRITA_INITIAL_ADMIN_PASSWORD from the environment now.\n");
} catch(Throwable $e) {fwrite(STDERR,"Setup failed: ".$e->getMessage()."\n");exit(1);}
