<?php
// API pre správu. TV ho nevolajú, čítajú len statické súbory v public/.
declare(strict_types=1);
ini_set('display_errors', '0');

const APP_VERSION = 1;
const LOCS = ['avion', 'bory', 'eurovea', 'vivo'];
const ROWS = ['fresh' => [45,45,95,95,95,95], 'koliba' => [45,45,95,95,95,95,95,95,45,95]];
const COOKIE = 'tvm';
const SESSION_DAYS = 30;

$DATA = __DIR__ . '/data';
$PUB = __DIR__ . '/public';

function out(int $code, array $body): void {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  header('X-Content-Type-Options: nosniff');
  echo json_encode($body, JSON_UNESCAPED_UNICODE);
  exit;
}
function fail(int $code, string $msg, array $extra = []): void { out($code, ['error' => $msg] + $extra); }

// Súbory v data/ začínajú <?php exit, takže sa nedajú stiahnuť ani bez .htaccess.
function readData(string $name, $default = []) {
  global $DATA;
  $raw = @file_get_contents("$DATA/$name.php");
  if ($raw === false) return $default;
  $pos = strpos($raw, "\n");
  $json = json_decode(substr($raw, $pos + 1), true);
  if (!is_array($json)) fail(500, "Poškodený súbor data/$name.php");
  return $json;
}
function atomic(string $path, string $content): void {
  $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
  if (@file_put_contents($tmp, $content) === false || !@rename($tmp, $path)) {
    @unlink($tmp);
    fail(500, 'Server nemá právo zapisovať do priečinkov data/ a public/.');
  }
}
function writeData(string $name, array $value): void {
  global $DATA;
  atomic("$DATA/$name.php", "<?php exit; ?>\n" . json_encode($value, JSON_UNESCAPED_UNICODE));
}
function writeMenu(string $loc, string $brand, array $menu, int $rev): void {
  global $PUB;
  atomic("$PUB/$loc-$brand.json", json_encode(['v' => APP_VERSION, 'rev' => $rev, 'menu' => $menu], JSON_UNESCAPED_UNICODE));
}
function readMenu(string $loc, string $brand): array {
  global $PUB;
  $j = json_decode((string)@file_get_contents("$PUB/$loc-$brand.json"), true);
  if (!is_array($j)) fail(500, 'Menu sa nedá načítať.');
  return $j;
}
function findUser(array $users, $name): ?int {
  $name = strtolower(trim((string)$name));
  foreach ($users as $i => $u) if (strtolower($u['name']) === $name) return $i;
  return null;
}
function account(string $name, bool $admin, array $locs): array {
  return ['name' => $name, 'admin' => $admin, 'locs' => $locs, 'hash' => '', 'fails' => 0, 'until' => 0];
}
function validName(string $n): bool { return preg_match('/^[\p{L}\p{N} ._-]{1,30}$/uD', $n) === 1; }
function validPin($pin): bool { return is_string($pin) && preg_match('/^\d{4}$/D', $pin) === 1; }
function hashPin(string $pin): string { return password_hash($pin, PASSWORD_DEFAULT); }

function cookie(string $value, int $expires): void {
  // Secure vždy okrem skúšania na vlastnom počítači; za proxy PHP o HTTPS nemusí vedieť
  $secure = !preg_match('/^(127\.0\.0\.1|localhost)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '');
  $path = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
  setcookie(COOKIE, $value, ['expires' => $expires, 'path' => $path, 'secure' => $secure, 'httponly' => true, 'samesite' => 'Strict']);
}
function startSession(string $name): void {
  $token = bin2hex(random_bytes(32));
  $sessions = array_filter(readData('sessions'), function ($s) { return $s['exp'] > time(); });
  $sessions[hash('sha256', $token)] = ['name' => $name, 'exp' => time() + SESSION_DAYS * 86400];
  writeData('sessions', $sessions);
  cookie($token, time() + SESSION_DAYS * 86400);
}
function dropSessions(string $name): void {
  writeData('sessions', array_filter(readData('sessions'), function ($s) use ($name) { return $s['name'] !== $name; }));
}
function me(array $users): ?array {
  $s = readData('sessions')[hash('sha256', (string)($_COOKIE[COOKIE] ?? ''))] ?? null;
  if (!$s || $s['exp'] < time()) return null;
  $i = findUser($users, $s['name']);
  return $i === null ? null : $users[$i];
}
function profile(array $u): array {
  return ['name' => $u['name'], 'admin' => $u['admin'], 'locs' => $u['admin'] ? LOCS : array_values($u['locs'])];
}
// najviac 30 zlých pokusov za hodinu z jednej adresy
function throttle(bool $record): void {
  $ip = $_SERVER['REMOTE_ADDR'] ?? '?';
  // ak je pred serverom proxy vo vnútornej sieti, skutočná adresa je posledná v X-Forwarded-For
  if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) && !empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
    $hops = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
    $ip = trim(end($hops));
  }
  $all = [];
  foreach (readData('throttle') as $k => $times) {
    $times = array_values(array_filter($times, function ($t) { return $t > time() - 3600; }));
    if ($times) $all[$k] = $times;
  }
  if (count($all[$ip] ?? []) >= 30) fail(429, 'Priveľa pokusov. Skús o hodinu.');
  if ($record) { $all[$ip][] = time(); writeData('throttle', $all); }
}
function cleanMenu($menu, string $brand): array {
  $limits = ROWS[$brand];
  if (!is_array($menu) || count($menu) !== count($limits)) fail(400, 'Neúplné menu.');
  $out = [];
  foreach (array_values($menu) as $i => $row) {
    if (!is_array($row) || count($row) !== 4 || !is_string($row[0]) || !is_array($row[1])) fail(400, 'Zlý riadok menu.');
    $name = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $row[0]) ?? '');
    if (preg_match_all('/./u', $name) > $limits[$i]) fail(400, 'Text je pridlhý.');
    $alg = [];
    foreach ($row[1] as $a) if (is_int($a) && $a >= 1 && $a <= 14 && !in_array($a, $alg, true)) $alg[] = $a;
    if (!is_int($row[2]) || !is_int($row[3]) || $row[2] < 0 || $row[2] > 25 || $row[3] < 0 || $row[3] > 90 || $row[3] % 10) fail(400, 'Zlá cena.');
    $out[] = [$name, $alg, $row[2], $row[3]];
  }
  return $out;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'tvmenu') fail(400, 'Zlá požiadavka.');
$raw = (string)file_get_contents('php://input', false, null, 0, 65536);
$in = json_decode($raw, true);
if (!is_array($in)) fail(400, 'Zlá požiadavka.');

if (!is_dir($DATA) && !@mkdir($DATA, 0750)) fail(500, 'Chýba priečinok data/.');
if (!is_dir($PUB) && !@mkdir($PUB, 0755)) fail(500, 'Chýba priečinok public/.');
$lock = @fopen("$DATA/lock", 'c');
if (!$lock || !flock($lock, LOCK_EX)) fail(500, 'Server nemá právo zapisovať do priečinka data/.');

$users = readData('users');
$ready = false;
foreach ($users as $u) if ($u['admin'] && $u['hash'] !== '') $ready = true;
$action = (string)($in['action'] ?? '');

if (!$ready) {
  // Prvé spustenie: kód zo súboru data/setup-code.php prečíta len ten, kto má prístup k súborom.
  $code = readData('setup-code', null);
  if ($code === null) { $code = ['code' => bin2hex(random_bytes(5))]; writeData('setup-code', $code); }
  if ($action !== 'setup') out(200, ['setup' => true]);
  throttle(false);
  if (!hash_equals($code['code'], strtolower(trim((string)($in['code'] ?? ''))))) { throttle(true); fail(403, 'Nesprávny kód.'); }
  // Mená hlavných účtov sa zadajú tu, v kóde nie sú. Ostatné účty pridá hlavný účet v správe.
  $users = [];
  foreach (array_slice((array)($in['admins'] ?? []), 0, 5) as $a) {
    $n = is_array($a) && is_string($a['name'] ?? null) ? trim($a['name']) : '';
    if (!validName($n) || findUser($users, $n) !== null) fail(400, 'Zadaj meno hlavného účtu, každé len raz.');
    if (!validPin($a['pin'] ?? null)) fail(400, "PIN pre $n musia byť 4 čísla.");
    $u = account($n, true, []); $u['hash'] = hashPin($a['pin']); $users[] = $u;
  }
  if (!$users) fail(400, 'Zadaj aspoň jeden hlavný účet.');
  $seed = json_decode((string)@file_get_contents(__DIR__ . '/seed/seed.json'), true);
  if (!is_array($seed)) fail(500, 'Chýba seed/seed.json.');
  foreach (LOCS as $l) foreach (array_keys(ROWS) as $b) if (!is_file("$PUB/$l-$b.json")) writeMenu($l, $b, $seed["$l-$b"], 1);
  writeData('users', $users);
  @unlink("$DATA/setup-code.php");
  out(200, ['ok' => true]);
}

if ($action === 'login') {
  throttle(false);
  $i = findUser($users, $in['name'] ?? '');
  $pin = (string)($in['pin'] ?? '');
  if ($i !== null) {
    $u = &$users[$i];
    // bežný účet sa po 10 chybách zamkne; hlavný sa po dni odomkne sám, aby nikto nezamkol všetkých
    if (!$u['admin'] && $u['fails'] >= 10) fail(403, 'Účet je zamknutý. Odomkne ho hlavný účet.');
    if ($u['until'] > time()) fail(429, 'Priveľa pokusov. Skús o ' . (int)ceil(($u['until'] - time()) / 60) . ' min.');
    if ($u['hash'] !== '' && password_verify($pin, $u['hash'])) {
      $u['fails'] = 0; $u['until'] = 0; writeData('users', $users);
      startSession($u['name']);
      out(200, ['me' => profile($u)]);
    }
    $u['fails']++;
    if ($u['fails'] % 5 === 0) $u['until'] = time() + ($u['admin'] && $u['fails'] >= 10 ? 86400 : 900);
    writeData('users', $users);
  }
  throttle(true);
  fail(403, 'Nesprávne meno alebo PIN.');
}

$me = me($users);
if ($action === 'me') out(200, ['me' => $me ? profile($me) : null]);
if (!$me) fail(401, 'Prihlás sa znova.');

if ($action === 'logout') {
  $sessions = readData('sessions');
  unset($sessions[hash('sha256', (string)($_COOKIE[COOKIE] ?? ''))]);
  writeData('sessions', $sessions);
  cookie('', 1);
  out(200, ['ok' => true]);
}

if ($action === 'menu' || $action === 'publish') {
  $loc = (string)($in['loc'] ?? ''); $brand = (string)($in['brand'] ?? '');
  if (!in_array($loc, LOCS, true) || !isset(ROWS[$brand])) fail(400, 'Neznáma prevádzka.');
  if (!in_array($loc, profile($me)['locs'], true)) fail(403, 'Túto prevádzku nemáš pridelenú.');
  $history = readData("history-$loc-$brand");
  $current = readMenu($loc, $brand);
  if ($action === 'publish') {
    $menu = cleanMenu($in['menu'] ?? null, $brand);
    if (($in['rev'] ?? null) !== $current['rev']) {
      fail(409, 'Medzitým zverejnil ' . ($history[0]['who'] ?? 'niekto iný') . '.', ['rev' => $current['rev']]);
    }
    // pôvodné menu si odlož, aby sa dalo vrátiť aj po prvom zverejnení
    if (!$history) $history[] = ['who' => '', 'what' => 'pôvodné menu', 'when' => time(), 'menu' => $current['menu']];
    $current = ['rev' => $current['rev'] + 1, 'menu' => $menu];
    array_unshift($history, ['who' => $me['name'], 'what' => !empty($in['restore']) ? 'obnovil(a)' : 'zverejnil(a)', 'when' => time(), 'menu' => $menu]);
    $history = array_slice($history, 0, 15);
    writeMenu($loc, $brand, $menu, $current['rev']);
    writeData("history-$loc-$brand", $history);
  }
  out(200, ['menu' => $current['menu'], 'rev' => $current['rev'], 'history' => $history]);
}

// ďalej len hlavné účty
if (!$me['admin']) fail(403, 'Na toto nemáš právo.');
$name = trim((string)($in['name'] ?? ''));
$i = findUser($users, $name);

if ($action === 'userAdd') {
  if (!validName($name) || $i !== null) fail(400, 'Zadaj meno, ktoré ešte nie je.');
  if (!validPin($in['pin'] ?? null)) fail(400, 'PIN musia byť 4 čísla.');
  $u = account($name, false, []); $u['hash'] = hashPin($in['pin']); $users[] = $u;
} elseif ($action !== 'users') {
  if ($i === null) fail(404, 'Taký účet nie je.');
  if ($action === 'userLocs') {
    $users[$i]['locs'] = array_values(array_intersect(LOCS, (array)($in['locs'] ?? [])));
  } elseif ($action === 'userPin') {
    if (!validPin($in['pin'] ?? null)) fail(400, 'PIN musia byť 4 čísla.');
    $users[$i]['hash'] = hashPin($in['pin']); $users[$i]['fails'] = 0; $users[$i]['until'] = 0;
    dropSessions($users[$i]['name']);
    if ($users[$i]['name'] === $me['name']) startSession($me['name']);
  } elseif ($action === 'userUnlock') {
    $users[$i]['fails'] = 0; $users[$i]['until'] = 0;
  } elseif ($action === 'userDelete') {
    if ($users[$i]['admin']) fail(400, 'Hlavný účet sa nedá zmazať.');
    dropSessions($users[$i]['name']);
    array_splice($users, $i, 1);
  } else fail(400, 'Neznáma akcia.');
}
if ($action !== 'users') writeData('users', $users);
out(200, ['users' => array_map(function ($u) {
  return ['name' => $u['name'], 'admin' => $u['admin'], 'locs' => $u['locs'], 'hasPin' => $u['hash'] !== '', 'locked' => $u['fails'] >= 5];
}, $users)]);
