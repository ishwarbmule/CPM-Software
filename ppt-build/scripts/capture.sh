#!/usr/bin/env bash
# ppt-build/scripts/capture.sh
# ------------------------------------------------------------------
# Captures the complete dark-mode screenshot library for the DE-CPM
# sales deck: every admin section (desktop 1440x900), the admin panel
# tabs, analyst / finance / auditor desktops, landing pages, and all
# team apps at mobile size (390x844), from the live demo.
# ------------------------------------------------------------------
set -u
URL="https://cpm.domainexpansion.in"
ROOT="/home/z/my-project/ppt-build/shots"
mkdir -p "$ROOT/desktop" "$ROOT/mobile"

AB="agent-browser"
say() { echo "[$(date +%H:%M:%S)] $*"; }
fail=0

dark() { $AB eval "localStorage.setItem('theme','dark');document.documentElement.classList.add('dark');'ok'" >/dev/null; }
wait_ready() { $AB wait --load networkidle >/dev/null 2>&1; sleep 1.0; }

click_section() {
  local title="$1"
  $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('aside nav button, aside nav a'));for(var i=0;i<els.length;i++){var e=els[i];if(e.textContent.trim()==='$title'){e.click();return 'clicked';}}return 'MISS';})()" 2>/dev/null
}
click_any() {
  local title="$1"
  $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){var e=els[i];if(e.textContent.trim()==='$title'){e.click();return 'clicked';}}return 'MISS';})()" 2>/dev/null
}
click_tab() {
  local title="$1"
  $AB eval "(function(){var navs=document.querySelectorAll('nav');var nav=navs[navs.length-1];if(!nav)return 'MISS';var els=[].slice.call(nav.querySelectorAll('button, a'));for(var i=0;i<els.length;i++){if(els[i].textContent.trim()==='$title'){els[i].click();return 'clicked';}}return 'MISS';})()" 2>/dev/null
}
reset_session() {
  $AB open "$URL/login" >/dev/null 2>&1
  $AB eval "fetch('/api/auth/logout',{method:'POST'}).catch(function(){});fetch('/api/vendor-portal/logout',{method:'POST'}).catch(function(){});'ok'" >/dev/null 2>&1
  $AB cookies clear >/dev/null 2>&1
  $AB storage local clear >/dev/null 2>&1
}

# login via portal page; demo buttons render without spaces: "user1234Firm"
login_portal() { # $1 portal  $2 username
  local portal="$1" user="$2" attempt url
  for attempt in 1 2 3 4; do
    $AB open "$URL/login/$portal" >/dev/null
    wait_ready
    dark
    $AB eval "(function(){var els=[].slice.call(document.querySelectorAll('button, a'));var needle='$user'+'1234';for(var i=0;i<els.length;i++){var t=els[i].textContent.replace(/\s+/g,'');if(t.indexOf(needle)===0){els[i].click();return 'clicked';}}return 'MISS';})()" >/dev/null 2>&1
    sleep 0.4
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

snap_desktop() { sleep 0.8; $AB screenshot "$ROOT/desktop/$1.png" >/dev/null && say "  desktop/$1" || { echo "  !! miss $1"; fail=1; }; }
snap_mobile()  { sleep 0.8; $AB screenshot "$ROOT/mobile/$1.png"  >/dev/null && say "  mobile/$1"  || { echo "  !! miss $1"; fail=1; }; }

# ------------------------------------------------------------------
say "DESKTOP: admin panel + all sections"
reset_session
$AB set viewport 1440 900 >/dev/null
$AB open "$URL/login/admin" >/dev/null; wait_ready; dark
snap_desktop login-admin
login_portal "admin" "ishwar"
for t in Overview Team\ Accounts Vendor\ Access Firm\ Details Project\ Details Masters\ \&\ Requirements Security; do
  safe=$(echo "$t" | tr -d ' &')
  click_any "$t" >/dev/null
  snap_desktop "admin-$safe"
done

SECTIONS=(
  "Project Hub:project-hub"
  "Dashboard:dashboard"
  "Approvals Queue:approvals-queue"
  "Daily Workbook:daily-workbook"
  "Task Broadcast:broadcast-tasks"
  "Material Receipt & Issue:material-requests"
  "Gate & Weighbridge Log:gate-register"
  "Labor & Mistri Hazri:labor-attendance"
  "Machinery Logbook:machinery-logbook"
  "Site Petty Cash:site-petty-cash"
  "New Project:new-project"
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
  "RA Bills & Invoices:client-invoices"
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
  "All Accounts & Logins:accounts"
  "Firm Profile & Preferences:firm-settings"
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
say "DESKTOP: analyst / finance / auditor"
reset_session
$AB set viewport 1440 900 >/dev/null
login_portal "analyst" "CPM Analyst"
snap_desktop analyst-console
reset_session
login_portal "finance" "neha"
snap_desktop finance-desktop
reset_session
login_portal "auditor" "mehta"
snap_desktop auditor-desktop

# ------------------------------------------------------------------
say "DESKTOP: landing + hub"
reset_session
$AB open "$URL/" >/dev/null; wait_ready; dark
snap_desktop landing-hero
$AB eval "window.scrollTo(0, document.body.scrollHeight*0.38); 'ok'" >/dev/null; sleep 0.7
snap_desktop landing-portals
$AB eval "window.scrollTo(0, document.body.scrollHeight*0.72); 'ok'" >/dev/null; sleep 0.7
snap_desktop landing-flow
$AB open "$URL/login" >/dev/null; wait_ready; dark
snap_desktop login-hub

# ------------------------------------------------------------------
say "MOBILE: team apps"
$AB set viewport 390 844 >/dev/null
$AB open "$URL/login" >/dev/null; wait_ready; dark
snap_mobile m-login-hub

# vendor
login_portal "vendor" "sharma"
snap_mobile m-vendor-requests
click_any "Dispatch" >/dev/null; sleep 0.8
snap_mobile m-vendor-dispatch
click_tab "History" >/dev/null || click_any "History" >/dev/null; sleep 0.8
snap_mobile m-vendor-history

# site engineer
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "site-engineer" "rahul"
snap_mobile m-engineer-home
click_tab "Actions" >/dev/null || click_any "Actions" >/dev/null; wait_ready; snap_mobile m-engineer-actions
click_tab "Requests" >/dev/null || click_any "Requests" >/dev/null; wait_ready; snap_mobile m-engineer-requests
click_tab "Workbook" >/dev/null || click_any "Workbook" >/dev/null; wait_ready; snap_mobile m-engineer-workbook

# manager
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "manager" "rajesh"
snap_mobile m-manager-home
click_tab "Approvals" >/dev/null || click_any "Approvals" >/dev/null; wait_ready; snap_mobile m-manager-approvals
click_tab "Attendance" >/dev/null || click_any "Attendance" >/dev/null; wait_ready; snap_mobile m-manager-attendance

# supervisor
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "supervisor" "vikas"
snap_mobile m-supervisor-home

# operator
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "operator" "suresh"
snap_mobile m-operator-shift
click_tab "Tasks" >/dev/null || click_any "Tasks" >/dev/null; wait_ready; snap_mobile m-operator-tasks

# finance mobile
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "finance" "neha"
snap_mobile m-finance-home

# auditor mobile
reset_session
$AB set viewport 390 844 >/dev/null
login_portal "auditor" "mehta"
snap_mobile m-auditor-home

say "CAPTURE COMPLETE (fail flag: $fail)"
echo "desktop shots: $(ls "$ROOT/desktop" | wc -l) | mobile shots: $(ls "$ROOT/mobile" | wc -l)"
exit $fail
