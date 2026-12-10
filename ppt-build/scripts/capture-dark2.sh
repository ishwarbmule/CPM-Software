#!/usr/bin/env bash
# ppt-build/scripts/capture-dark2.sh
# ------------------------------------------------------------------
# Re-captures the deck's screenshot library fully in DARK mode with
# seeded, project-scoped data:
#   desktop: admin panel tabs, app hub (project cards), dashboard +
#            every operations section under Skyline Tower
#   mobile:  vendor app (dark) + manager app inside a project
# Existing analyst/finance/auditor desktops, landing/login shots and
# the other team-app mobile shots are already dark + populated and are
# kept as-is.
# ------------------------------------------------------------------
set -u
URL="https://cpm.domainexpansion.in"
ROOT="/home/z/my-project/ppt-build/shots"
AB="agent-browser"
say() { echo "[$(date +%H:%M:%S)] $*"; }
fail=0

wait_ready() { $AB wait --load networkidle >/dev/null 2>&1; sleep 1.0; }

dark_reload() {  # ensure dark: set storage, reload, assert class
  $AB eval "localStorage.setItem('theme','dark');location.reload();'ok'" >/dev/null 2>&1
  sleep 2.0
  wait_ready
  assert_dark "$1"
}
assert_dark() {
  local c
  c=$($AB eval "document.documentElement.classList.contains('dark')" 2>/dev/null || echo err)
  if [ "$c" != "true" ]; then say "  !! NOT DARK at $1"; fail=1; fi
}
audit_empty() {  # flag empty-state screens
  local tag="$1"
  local r
  r=$($AB eval "(function(){var t=document.body.innerText;var hits=[];['Nothing yet','nothing yet','No deadlines','0 results'].forEach(function(s){if(t.indexOf(s)>-1)hits.push(s);});return hits.length?hits.join(','):'ok';})()" 2>/dev/null || echo err)
  [ "$r" != "ok" ] && say "  NOTE [$tag] empty-state markers: $r"
}

reset_session() {
  $AB open "$URL/login" >/dev/null 2>&1
  $AB eval "fetch('/api/auth/logout',{method:'POST'}).catch(function(){});fetch('/api/vendor-portal/logout',{method:'POST'}).catch(function(){});'ok'" >/dev/null 2>&1
  $AB cookies clear >/dev/null 2>&1
  $AB storage local clear >/dev/null 2>&1
}

click_any() {
  local title="$1"
  $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){var e=els[i];if(e.offsetParent&&e.textContent.trim()==='$title'){e.click();return 'clicked';}}return 'MISS';})()" 2>/dev/null
}
click_section() {
  local title="$1"
  $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('aside nav button, aside nav a'));for(var i=0;i<els.length;i++){var e=els[i];if(e.textContent.trim()==='$title'){e.click();return 'clicked';}}return 'MISS';})()" 2>/dev/null
}

login_portal() { # $1 portal  $2 user
  local portal="$1" user="$2" attempt url
  for attempt in 1 2 3 4; do
    $AB open "$URL/login/$portal" >/dev/null
    wait_ready
    dark_reload "login/$portal"
    $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));var needle='$user'+'1234';for(var i=0;i<els.length;i++){var t=els[i].textContent.replace(/\s+/g,'');if(t.indexOf(needle)===0){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
    sleep 0.5
    click_any "Sign in" >/dev/null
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

snap_desktop() { sleep 0.9; audit_empty "$1"; $AB screenshot "$ROOT/desktop/$1.png" >/dev/null && say "  desktop/$1" || { echo "  !! miss $1"; fail=1; }; }
snap_mobile()  { sleep 0.9; audit_empty "$1"; $AB screenshot "$ROOT/mobile/$1.png"  >/dev/null && say "  mobile/$1"  || { echo "  !! miss $1"; fail=1; }; }

# ------------------------------------------------------------------
say "DESKTOP: admin panel tabs"
reset_session
$AB set viewport 1440 900 >/dev/null
login_portal "admin" "ishwar"
for t in Overview Team\ Accounts Vendor\ Access Firm\ Details Project\ Details Masters\ \&\ Requirements Security; do
  safe=$(echo "$t" | tr -d ' &')
  click_any "$t" >/dev/null
  wait_ready
  snap_desktop "admin-$safe"
done

say "DESKTOP: app hub (project cards) + operations under Skyline Tower"
$AB open "$URL/app" >/dev/null
wait_ready
dark_reload "app-hub"
snap_desktop app-hub
# enter the project with the richest seeded data: Skyline Tower
$AB eval "(function(){var cards=document.querySelectorAll('div');for(var i=0;i<cards.length;i++){var c=cards[i];if(c.className&&typeof c.className==='string'&&c.className.indexOf('rounded')>-1&&c.textContent.indexOf('Skyline Tower')>-1&&c.textContent.indexOf('Contract Value')>-1){var btn=c.querySelector('button');var bs=c.querySelectorAll('button');for(var j=0;j<bs.length;j++){if(bs[j].textContent.trim()==='Enter'){bs[j].click();return 'entered';}}} }return 'MISS';})()" 2>&1 | head -1
sleep 3
wait_ready
assert_dark "operations"
snap_desktop dashboard

SECTIONS=(
  "Approvals Queue:approvals-queue"
  "Daily Workbook:daily-workbook"
  "Task Broadcast:broadcast-tasks"
  "Material Receipt & Issue:material-requests"
  "Gate & Weighbridge Log:gate-register"
  "Labor & Mistri Hazri:labor-attendance"
  "Machinery Logbook:machinery-logbook"
  "Site Petty Cash:site-petty-cash"
  "Site Progress & Photos:site-progress"
  "Custom Milestone Tracker:milestones"
  "Sub-Contractor Management:subcontractors"
  "Team & Project Assignment:project-team"
  "Requirements & Masters:requirements"
  "Vendor Master Directory:vendor-directory"
  "Rate Contracts & POs:purchase-orders"
  "GRN & 3-Way Matching:grn-matching"
  "Vendor Invoices & Matching:vendor-invoices"
  "Vendor Payment Management:vendor-payments"
  "RA Bills & Invoices (GST Format):client-invoices"
  "Receivables Aging:receivables-aging"
  "Govt File Movement Tracker:file-tracker"
  "Client Receipts & TDS Certificates:client-receipts"
  "Retention Money & EMD Vault:retention-emd"
  "Advances, EMD & Deposits:advances-emd"
  "Project-wise P&L:pnl"
  "Work-In-Progress (WIP) Tracker:wip-tracker"
  "Bank & Cash Management:bank-cash"
  "Scrap & Waste Income:scrap-income"
  "Staff Payroll:payroll"
  "Daybook / Journal Entries:daybook"
  "GST Filing (GSTR-1, 3B, 9):gst-filing"
  "ITC Reconciliation Register:itc-register"
  "TDS Deducted & Payable:tds-register"
  "Tax Calendar:tax-calendar"
  "Bank Account Register:bank-accounts"
  "Loan Management:loan-management"
  "EMI Calendar & Alerts:emi-calendar"
  "Executive MIS Reports:reports-mis"
  "All Financial Reports:reports-financial"
  "All Operational Reports:reports-operational"
  "Export Center:reports-export"
  "Project Report PPTs:project-ppt"
  "Document Vault:document-vault"
  "Alerts & Notifications:alerts-notifications"
)
for item in "${SECTIONS[@]}"; do
  title="${item%%:*}"; name="${item##*:}"
  res=$(click_section "$title")
  if [ "$res" != "clicked" ]; then
    click_any "$title" >/dev/null
  fi
  wait_ready
  snap_desktop "$name"
done

# ------------------------------------------------------------------
say "MOBILE: vendor app in dark"
reset_session
$AB set viewport 390 844 >/dev/null
$AB open "$URL/login/vendor" >/dev/null
wait_ready
dark_reload "login/vendor"
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){var t=els[i].textContent.replace(/\s+/g,'');if(t.indexOf('sharma1234')===0){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
sleep 0.6
$AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button'));for(var i=0;i<els.length;i++){var t=els[i].textContent.toLowerCase();if(els[i].offsetParent&&(t.indexOf('sign in')>-1||t.indexOf('open vendor')>-1)){els[i].click();return 'ok';}}return 'miss';})()" >/dev/null 2>&1
sleep 3
wait_ready
assert_dark "vendor"
snap_mobile m-vendor-requests
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var els=nav?[].slice.call(nav.querySelectorAll('button, a')):[];for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='Dispatch'){els[i].click();return 'ok';}}return 'MISS';})()" >/dev/null 2>&1
sleep 1.2
snap_mobile m-vendor-dispatch
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var els=nav?[].slice.call(nav.querySelectorAll('button, a')):[];for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='History'){els[i].click();return 'ok';}}return 'MISS';})()" >/dev/null 2>&1
sleep 1.2
snap_mobile m-vendor-history

say "MOBILE: manager app (home hub + inside project)"
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "manager" "rajesh"
snap_mobile m-manager-home
# enter Metro Station U-4 (manager's assigned project)
$AB eval "(function(){var els=document.querySelectorAll('button');for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='Enter'&&els[i].offsetParent){var card=els[i].closest('div');var p=document.querySelectorAll('div');els[i].click();return 'entered';}}return 'MISS';})()" >/dev/null 2>&1
sleep 2.5
wait_ready
assert_dark "manager-project"
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var els=nav?[].slice.call(nav.querySelectorAll('button, a')):[];for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='Approvals'){els[i].click();return 'ok';}}return 'MISS';})()" >/dev/null 2>&1
sleep 1.2
snap_mobile m-manager-approvals
$AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];var els=nav?[].slice.call(nav.querySelectorAll('button, a')):[];for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='Attendance'){els[i].click();return 'ok';}}return 'MISS';})()" >/dev/null 2>&1
sleep 1.2
snap_mobile m-manager-attendance

say "DARK CAPTURE 2 COMPLETE (fail flag: $fail)"
echo "desktop shots: $(ls "$ROOT/desktop" | wc -l) | mobile shots: $(ls "$ROOT/mobile" | wc -l)"
exit $fail
