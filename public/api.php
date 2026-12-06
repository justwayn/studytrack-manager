<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
ini_set('session.gc_maxlifetime', '2592000');
session_save_path(__DIR__ . '/../data');
session_name('studytrack_demo');
session_set_cookie_params(['lifetime'=>2592000,'httponly'=>true,'samesite'=>'Strict','secure'=>!empty($_SERVER['HTTPS'])]);
session_start();
$_SESSION['csrf'] ??= bin2hex(random_bytes(24));
require __DIR__.'/db.php';
function reply(int $status, array $data): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
if (empty($_SESSION['user_id'])) reply(401, ['error'=>'Please sign in to use your study workspace.']);
function validDate(mixed $v): bool { if (!is_string($v)) return false; $d = DateTime::createFromFormat('!Y-m-d', $v); return $d && $d->format('Y-m-d') === $v; }
function validText(mixed $v,int $max,bool $empty=false): bool {return is_string($v) && strlen($v)<=$max && ($empty || trim($v)!=='');}
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') { $s=$pdo->prepare('SELECT workspace,plan FROM users WHERE id=?');$s->execute([(int)$_SESSION['user_id']]);$u=$s->fetch();$saved=$u&&$u['workspace']?json_decode($u['workspace'],true):null;reply(200,['state'=>$saved,'csrf'=>$_SESSION['csrf'],'plan'=>$u['plan']??'free']); }
if ($method !== 'POST') { header('Allow: GET, POST'); reply(405,['error'=>'Method not allowed']); }
if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) reply(403,['error'=>'Refresh this page and try again.']);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0)>500000) reply(413,['error'=>'This workspace is too large to save.']);
$body = json_decode(file_get_contents('php://input'),true);
$state = $body['state'] ?? null;
if (!is_array($state) || !is_array($state['tasks'] ?? null) || !is_array($state['sessions'] ?? null) || count($state['tasks'])>500 || count($state['sessions'])>5000) reply(422,['error'=>'Invalid workspace data.']);
$planStmt=$pdo->prepare('SELECT plan FROM users WHERE id=?');$planStmt->execute([(int)$_SESSION['user_id']]);$accountPlan=$planStmt->fetchColumn()?:'free';$maxTasks=$accountPlan==='free'?10:($accountPlan==='pro'?100:500);$maxSessions=$accountPlan==='free'?100:($accountPlan==='pro'?1000:5000);$ids=[];
if(count($state['tasks'])>$maxTasks)reply(403,['error'=>$accountPlan==='free'?'Free includes up to 10 assignments. Explore Pro for a larger study space.':"Your {$accountPlan} plan supports up to {$maxTasks} assignments."]);
if(count($state['sessions'])>$maxSessions)reply(403,['error'=>"Your {$accountPlan} plan focus history limit has been reached."]);
foreach ($state['tasks'] as $task) {
 if (!is_array($task) || !validText($task['id']??null,80) || isset($ids[$task['id']]) || !validText($task['title']??null,400) || !validText($task['subject']??null,200) || !validText($task['notes']??null,4000,true) || !in_array($task['type']??null,['Research paper','Exam preparation','Project','Homework','Presentation'],true) || !in_array($task['priority']??null,['Low','Medium','High'],true) || !validDate($task['due']??null) || !is_array($task['steps']??null) || count($task['steps'])>40) reply(422,['error'=>'Please check the assignment fields.']);
 $ids[$task['id']]=true; $stepIds=[];
 foreach ($task['steps'] as $step) {
  if (!is_array($step) || !validText($step['id']??null,80) || isset($stepIds[$step['id']]) || !validText($step['title']??null,400) || !is_bool($step['done']??null) || !validDate($step['date']??null) || !is_int($step['minutes']??null) || $step['minutes']<1 || $step['minutes']>240) reply(422,['error'=>'Invalid study step.']);
  $stepIds[$step['id']]=true;
 }
}
$sessionIds=[];
foreach ($state['sessions'] as $s) {
 if (!is_array($s) || !validText($s['id']??null,80) || isset($sessionIds[$s['id']]) || !validDate($s['date']??null) || !is_int($s['minutes']??null) || $s['minutes']<1 || $s['minutes']>180) reply(422,['error'=>'Invalid focus session.']);
 $sessionIds[$s['id']]=true;
}
$clean=['tasks'=>array_values($state['tasks']),'sessions'=>array_values($state['sessions'])];$s=$pdo->prepare('UPDATE users SET workspace=? WHERE id=?');$s->execute([json_encode($clean,JSON_UNESCAPED_UNICODE),(int)$_SESSION['user_id']]);$_SESSION['state']=$clean;
reply(200,['saved'=>true]);
