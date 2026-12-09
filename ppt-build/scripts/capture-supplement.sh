#!/usr/bin/env bash
# ppt-build/scripts/capture-supplement.sh
# Re-captures the shots whose logins need manual credentials:
# analyst (desktop), vendor + supervisor (mobile).
set -u
URL="https://cpm.domainexpansion.in"
ROOT="/home/z/my-project/ppt-build/shots"
AB="agent-browser"
say() { echo "[$(date +%H:%M:%S)] $*"; }
fail=0

dark() { $AB eval "localStorage.setItem('theme','dark');document.documentElement.classList.add('dark');'ok'" >/dev/null; }
wait_ready() { $AB wait --load networkidle >/dev/null 2>&1; sleep 1.0; }

# type credentials into the first username + password inputs (React-safe)
fill_creds() {
  local user="$1" pass="$2"
  $AB eval "(function(u,p){function set(el,v){var s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));}
var ins=[].slice.call(document.querySelectorAll('input'));var uI=null,pI=null;
for(var i=0;i<ins.length;i++){if(ins[i].type==='password'){pI=ins[i];break;}}
for(var i=0;i<ins.length;i++){if(ins[i]!==pI&&ins[i].type!=='hidden'&&ins[i].offsetParent!==null){uI=ins[i];break;}}
if(!uI||!pI)return 'MISS inputs';set(uI,u);set(pI,p);return 'filled';})('$user','$pass')" 2>/dev/null
}
submit_login() {
  $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<els.length;i++){var t=els[i].textContent.toLowerCase();if(t.indexOf('sign in')>-1||t.indexOf('vendor app')>-1||t.indexOf('log in')>-1){if(els[i].offsetParent!==null){els[i].click();return 'submit';}}}return 'MISS submit';})()" 2>/dev/null
}
login_manual() { # $1 portal  $2 user  $3 pass
  local portal="$1" user="$2" pass="$3" attempt url
  for attempt in 1 2 3; do
    $AB open "$URL/login/$portal" >/dev/null
    wait_ready
    dark
    fill_creds "$user" "$pass" >/dev/null
    sleep 0.4
    submit_login >/dev/null
    sleep 2.5
    wait_ready
    url=$($AB get url 2>/dev/null || echo "")
    case "$url" in
      */login*) sleep 1 ;;
      *) say "  login ok: $user ($portal) -> $url"; return 0 ;;
    esac
  done
  say "  !! LOGIN FAILED: $user ($portal)"
  fail=1
  return 1
}
reset_session() {
  $AB open "$URL/login" >/dev/null 2>&1
  $AB eval "fetch('/api/auth/logout',{method:'POST'}).catch(function(){});fetch('/api/vendor-portal/logout',{method:'POST'}).catch(function(){});'ok'" >/dev/null 2>&1
  $AB cookies clear >/dev/null 2>&1
  $AB storage local clear >/dev/null 2>&1
}

# ---- analyst desktop ----
reset_session
$AB set viewport 1440 900 >/dev/null
login_manual "analyst" "CPM Analyst" "1234"
sleep 0.8; $AB screenshot "$ROOT/desktop/analyst-console.png" >/dev/null && say "  desktop/analyst-console" || fail=1

# ---- vendor mobile ----
reset_session
$AB set viewport 390 844 >/dev/null
login_manual "vendor" "sharma" "1234"
sleep 0.8; $AB screenshot "$ROOT/mobile/m-vendor-requests.png" >/dev/null && say "  mobile/m-vendor-requests" || fail=1
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<els.length;i++){var t=els[i].textContent.toLowerCase();if(t.indexOf('dispatch')>-1&&t.indexOf('history')<0&&els[i].offsetParent!==null){els[i].click();return 'ok';}}return 'MISS';})()" >/dev/null; sleep 1.0
$AB screenshot "$ROOT/mobile/m-vendor-dispatch.png" >/dev/null && say "  mobile/m-vendor-dispatch" || fail=1
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var els=nav?[].slice.call(nav.querySelectorAll('button, a')):[];for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='History'){els[i].click();return 'ok';}}for(var i=0;i<document.querySelectorAll('button').length;i++){var b=document.querySelectorAll('button')[i];if(b.textContent.trim()==='History'){b.click();return 'ok';}}return 'MISS';})()" >/dev/null; sleep 1.0
$AB screenshot "$ROOT/mobile/m-vendor-history.png" >/dev/null && say "  mobile/m-vendor-history" || fail=1

# ---- supervisor mobile ----
reset_session
$AB set viewport 390 844 >/dev/null
login_manual "supervisor" "vikas" "1234"
sleep 0.8; $AB screenshot "$ROOT/mobile/m-supervisor-home.png" >/dev/null && say "  mobile/m-supervisor-home" || fail=1

say "SUPPLEMENT COMPLETE (fail flag: $fail)"
exit $fail
