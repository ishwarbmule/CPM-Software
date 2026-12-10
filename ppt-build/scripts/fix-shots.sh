#!/usr/bin/env bash
# ppt-build/scripts/fix-shots.sh
# Targeted re-captures: vendor Dispatch tab (dark), vendor dispatch form
# (dark), manager Approvals tab (dark). Verifies expected content before
# each shot; retries the click if the view did not change.
set -u
URL="https://cpm.domainexpansion.in"
ROOT="/home/z/my-project/ppt-build/shots"
AB="agent-browser"
say() { echo "[$(date +%H:%M:%S)] $*"; }
fail=0

wait_ready() { $AB wait --load networkidle >/dev/null 2>&1; sleep 1.0; }
reset_session() {
  $AB open "$URL/login" >/dev/null 2>&1
  $AB eval "fetch('/api/auth/logout',{method:'POST'}).catch(function(){});fetch('/api/vendor-portal/logout',{method:'POST'}).catch(function(){});'ok'" >/dev/null 2>&1
  $AB cookies clear >/dev/null 2>&1
  $AB storage local clear >/dev/null 2>&1
}
dark_reload() {
  $AB eval "localStorage.setItem('theme','dark');location.reload();'ok'" >/dev/null 2>&1
  sleep 2.0; wait_ready
  local c; c=$($AB eval "document.documentElement.classList.contains('dark')" 2>/dev/null || echo err)
  [ "$c" != "true" ] && { say "  !! NOT DARK"; fail=1; }
}
# click a bottom-nav tab by exact label; verify content marker appeared
nav_click() { # $1 label  $2 expected-in-body
  local label="$1" expect="$2" try got
  for try in 1 2 3; do
    $AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];if(!nav)return 'NONAV';var els=[].slice.call(nav.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){if(els[i].offsetParent&&els[i].textContent.trim()==='$label'){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
    sleep 1.4
    got=$($AB eval "document.body.innerText.indexOf('$expect')>-1?'yes':'no'" 2>/dev/null || echo err)
    if [ "$got" = "yes" ]; then say "  tab '$label' ok (attempt $try)"; return 0; fi
  done
  say "  !! tab '$label' never showed '$expect'"
  fail=1; return 1
}
shot() { sleep 0.7; $AB screenshot "$ROOT/$1.png" >/dev/null && say "  saved $1" || { say "  !! miss $1"; fail=1; }; }

# ---------------- vendor: Dispatch tab + dispatch form (dark) ----------------
say "vendor app, dark"
reset_session
$AB set viewport 390 844 >/dev/null
$AB open "$URL/login/vendor" >/dev/null
wait_ready
dark_reload
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){var t=els[i].textContent.replace(/\s+/g,'');if(t.indexOf('sharma1234')===0){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
sleep 0.6
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<els.length;i++){var t=els[i].textContent.toLowerCase();if(els[i].offsetParent&&(t.indexOf('sign in')>-1||t.indexOf('open vendor')>-1)){els[i].click();return 'ok';}}return 'miss';})()" >/dev/null 2>&1
sleep 3
wait_ready
dark_reload
nav_click "Dispatch" "START VEHICLE JOURNEY"
shot mobile/m-vendor-dispatch
# open the dispatch form of the first accepted request
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var main=document.querySelectorAll('main, div');var btns=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<btns.length;i++){var b=btns[i];if(b.offsetParent&&b.textContent.trim()==='Dispatch'&&!(nav&&nav.contains(b))){b.click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
sleep 1.4
$AB eval "document.body.innerText.indexOf('Driver name')>-1?'yes':'no'" 2>&1
shot mobile/m-vendor-dispatch-form
nav_click "History" "DELIVERY HISTORY"
shot mobile/m-vendor-history

# ---------------- manager: Approvals tab (dark) ----------------
say "manager app, dark"
reset_session
$AB set viewport 390 844 >/dev/null
$AB open "$URL/login/manager" >/dev/null
wait_ready
dark_reload
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){var t=els[i].textContent.replace(/\s+/g,'');if(t.indexOf('rajesh1234')===0){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
sleep 0.5
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<els.length;i++){if(els[i].offsetParent&&els[i].textContent.toLowerCase().indexOf('sign in')>-1){els[i].click();return 'ok';}}return 'miss';})()" >/dev/null 2>&1
sleep 3
wait_ready
dark_reload
nav_click "Approvals" "Delegated approvals"
shot mobile/m-manager-approvals

say "FIX SHOTS COMPLETE (fail flag: $fail)"
exit $fail
