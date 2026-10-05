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
function reply(int $status, array $data): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function validDate(mixed $v): bool { if (!is_string($v)) return false; $d = DateTime::createFromFormat('!Y-m-d', $v); return $d && $d->format('Y-m-d') === $v; }
function validText(mixed $v,int $max,bool $empty=false): bool {return is_string($v) && strlen($v)<=$max && ($empty || trim($v)!=='');}
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') reply(200, ['state'=>$_SESSION['state'] ?? null,'csrf'=>$_SESSION['csrf']]);
if ($method !== 'POST') { header('Allow: GET, POST'); reply(405,['error'=>'Method not allowed']); }
if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) reply(403,['error'=>'Refresh this page and try again.']);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0)>500000) reply(413,['error'=>'This workspace is too large to save.']);
$body = json_decode(file_get_contents('php://input'),true);
$state = $body['state'] ?? null;
if (!is_array($state) || !is_array($state['tasks'] ?? null) || !is_array($state['sessions'] ?? null) || count($state['tasks'])>100 || count($state['sessions'])>1000) reply(422,['error'=>'Invalid workspace data.']);
$ids=[];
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
 if (!is_array($s) || !validText($s['id']??null,80) || isset($sessionIds[$s['id']]) || !validDate($s['date']??null) || !in_array($s['minutes']??null,[15,25,50],true)) reply(422,['error'=>'Invalid focus session.']);
 $sessionIds[$s['id']]=true;
}
$_SESSION['state'] = ['tasks'=>array_values($state['tasks']),'sessions'=>array_values($state['sessions'])];
reply(200,['saved'=>true]);
