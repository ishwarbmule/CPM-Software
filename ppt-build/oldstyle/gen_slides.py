# -*- coding: utf-8 -*-
"""Generates slides.html — the 38-slide DE-CPM deck, rebuilt from the
original screenshots with real dark-mode software shots embedded."""
import os
from deck_lib import CSS, W, H, icon, bullet, qbullet, browser, phone, callout_signal, callout_plain, callout_navy, eyebrow, h1

D = "shots/desktop/"
M = "shots/mobile/"
P = "photos/"

def wrap(body, cls=""):
    return '<div class="slide %s">%s</div>' % (cls, body)

slides = []

# ================================================================ 1. TITLE
s1 = f"""
<img class="bg" src="{P}crane-sky.jpg" style="left:58%;width:42%;height:100%;object-position:70% 30%">
<div class="ov" style="left:58%;width:42%;background:linear-gradient(90deg,#0A1831 0%,rgba(10,24,49,.30) 55%,rgba(10,24,49,.12) 100%)"></div>
<div class="ov" style="background:linear-gradient(135deg,#0A1831 0%,#0F234D 100%);width:58%;"></div>
<div style="position:absolute;inset:0;width:58%;padding:44px 58px;display:flex;flex-direction:column;">
  <div style="display:flex;align-items:center;gap:13px;">
    <div style="width:46px;height:46px;border-radius:12px;background:#1E40AF;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1.05;">
      <div style="font-size:12px;font-weight:800;color:#fff;letter-spacing:.02em">DE</div>
      <div style="font-size:9px;font-weight:800;color:#BFDBFE">CPM</div>
    </div>
    <div>
      <div style="font-size:21px;font-weight:800;color:#fff;letter-spacing:-.01em">DE-CPM</div>
      <div style="font-size:11px;color:#9DB2D9;margin-top:2px">Construction Project Management &nbsp;·&nbsp; by Domain Expansion</div>
    </div>
  </div>
  <div style="margin-top:64px;">
    <div style="font-size:12px;font-weight:800;letter-spacing:.3em;color:#7FB0E8;text-transform:uppercase">Product Demonstration</div>
    <div style="font-size:46px;line-height:1.16;font-weight:800;letter-spacing:-.02em;color:#fff;margin-top:16px">
      <span style="color:#7FB3E8">One system</span> for the<br>site, the ledger and<br>the file.
    </div>
  </div>
  <div style="margin-top:26px;font-size:15.5px;line-height:1.65;color:#C7D6EF;max-width:480px">
    DE-CPM runs an Indian contracting firm end to end — hazri to RA bill, diesel register to GST return — with one login per person and nothing re-typed twice.
  </div>
  <div style="display:flex;gap:10px;margin-top:26px">
    <span class="pill navy">{icon('layout-grid',14,'#9DC1F5')} 47 working sections</span>
    <span class="pill navy">{icon('layout-grid',14,'#9DC1F5')} 9 role apps</span>
    <span class="pill navy">{icon('languages',14,'#9DC1F5')} English · हिंदी · मराठी</span>
  </div>
  <div style="margin-top:auto;display:flex;align-items:center;gap:9px;font-size:12.5px;color:#8FA6CC;border-top:1px solid rgba(255,255,255,.12);padding-top:16px">
    {icon('check-circle',14,'#7FB0E8')} Demo deck – all screens are live software, not mockups.
  </div>
</div>
<div style="position:absolute;right:20px;bottom:16px;display:flex;align-items:center;gap:7px;background:rgba(6,14,30,.72);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:7px 14px;font-size:12px;color:#D8E4F7">
  {icon('map-pin',13,'#9DC1F5')} Live demo data · Pune, Maharashtra
</div>
"""
slides.append(wrap(s1, "dark-slide"))

# ================================================================ 2. WHY
def why_card(ic, t, d, warn):
    return f"""<div class="card" style="padding:24px 26px;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;gap:14px">
        <div class="ichip">{icon(ic,20)}</div>
        <div style="font-size:19px;font-weight:800;color:#0A1B33">{t}</div>
      </div>
      <div style="font-size:14.5px;line-height:1.6;color:#5A6B85;margin-top:13px;flex:1">{d}</div>
      <div style="display:flex;gap:9px;align-items:flex-start;margin-top:14px">
        <div style="font-size:15px;font-weight:800;color:#B45309;line-height:1.4">!</div>
        <div style="font-size:13.5px;font-weight:700;color:#B45309;line-height:1.4">{warn}</div>
      </div>
    </div>"""

s2 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('Why this software exists')}
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-top:14px">
    <div>{h1('Site truth and ledger truth<br>never matched.', rule=True, size=44)}</div>
    <div style="width:470px;font-size:16px;line-height:1.6;color:#5A6B85;margin-top:52px">
      Four registers run most sites. All four are written by hand, and all four disagree by month-end.
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:30px">
    {why_card('book-open','The hazri book','Ninety workers marked by hand each morning. The wage bill is prepared from what the floor wrote.','Ghost attendance is invisible until payday.')}
    {why_card('fuel','The diesel register','JCB hours sit in one notebook, fuel slips in another. No one can say what one rig actually burned last month.','Fuel theft stays quiet because nothing compares the two.')}
    {why_card('truck','The gate chowkidar','Trucks are noted as \u201capprox 2 brass\u201d. The ledger books full quantity; the shortfall is found in March.','Every approx is an unpaid gap.')}
    {why_card('hourglass','The month-end surprise','Profit is a feeling until the CA closes the books three weeks late — after the next RA bill is already filed.','Decisions are made on last quarter\u2019s numbers.')}
  </div>
  <div class="card" style="margin-top:22px;display:flex;align-items:center;gap:13px;padding:17px 24px;border-left:4px solid #B45309">
    {icon('alert-triangle',19,'#B45309')}
    <div style="font-size:15px;color:#33415C">Each gap is small daily. Over a <span class="orb">₹2 Cr</span> contract, the four together decide whether the year ends in profit or in court.</div>
  </div>
</div>
"""
slides.append(wrap(s2))

# ================================================================ 3. ONE SYSTEM, NINE DOORS
s3 = f"""
<div style="position:absolute;inset:0;padding:0 70px 0 80px;display:flex;gap:50px;align-items:center">
  <div style="width:590px;flex:none">
    {eyebrow('The System')}
    <div style="margin-top:12px">{h1('One system, nine doors.', rule=False, size=44)}</div>
    <div style="margin-top:22px;font-size:15.5px;line-height:1.62;color:#5A6B85">
      DE-CPM is a construction management platform built for Indian contracting firms — GST and Non-GST. Every person signs in on their own door: the CEO's Admin Panel, the manager's console, the engineer's field app, the operator's machine screen, the vendor's delivery app, the analyst's money portal.
    </div>
    <div style="margin-top:16px;font-size:15.5px;line-height:1.62;color:#5A6B85">
      Behind the doors sit 47 working sections: site diary, hazri, machinery and diesel, gate and weighbridge, procurement and GRN matching, RA billing, GST registers, payroll, loans, P&amp;L.
    </div>
    <div style="margin-top:16px;font-size:15.5px;line-height:1.62;color:#5A6B85">
      Every door installs on a phone as its own app — no app store needed.
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:26px">
      <div class="stat"><div class="n">47</div><div class="l">Sections</div></div>
      <div class="stat"><div class="n">9</div><div class="l">Role apps</div></div>
      <div class="stat"><div class="n">2</div><div class="l">Firm modes</div></div>
      <div class="stat"><div class="n">3</div><div class="l">Languages</div></div>
    </div>
  </div>
  <div style="flex:1">
    {browser('de-cpm · /login — nine separate sign-ins', D+'login-hub.png', 700, 437)}
    <div class="cap" style="margin-top:14px">The sign-in hub — every role has its own focused URL like <span class="blueb">/login/vendor</span> or <span class="blueb">/login/operator</span>.</div>
  </div>
</div>
"""
slides.append(wrap(s3))

# ================================================================ 4. HOW IT WORKS
def ncard(n, t, d, tall=False):
    mh = 'min-height:230px;' if tall else ''
    return f'<div class="ncard" style="{mh}"><div class="num"><div class="n">{n}</div><div class="ln"></div></div><div class="t">{t}</div><div class="d">{d}</div></div>'

s4 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('How it works')}
  <div style="margin-top:14px">{h1('From login to ledger in one working day.', rule=True, size=44)}</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:32px">
    {ncard('01','The owner opens the doors','Team and vendor accounts are created in the Admin Panel — one account, one role, one project scope each.', True)}
    {ncard('02','Everyone signs in on their own URL','Manager, engineer, operator, vendor, auditor. No shared passwords, ever.', True)}
    {ncard('03','One project at a time','A person enters a project; all 47 sections now show only that project\u2019s data. Switch project, switch context.', True)}
    {ncard('04','The day gets recorded once','Hazri, tasks, machine hours, diesel, gate weights and photos go in from phones at the site.', True)}
    {ncard('05','The owner approves','Every request that touches money waits in one queue with photos and full context attached.', True)}
    {ncard('06','Books close themselves','RA bills, vendor payments, GST registers and per-project P&amp;L are built from the same entries. Nothing is re-typed.', True)}
  </div>
  <div class="fnote" style="margin-top:32px">{icon('refresh-cw',15,'#38BDF8')} The site feeds the ledger directly — that single idea removes the re-typing, and the errors that come with it.</div>
</div>
"""
slides.append(wrap(s4))

# ================================================================ 5. PEOPLE & PERMISSIONS
def role_card(ic, t, d):
    return f"""<div class="card" style="padding:20px 22px">
      <div style="display:flex;gap:13px;align-items:center">
        <div class="ichip sm">{icon(ic,18)}</div>
        <div style="font-size:16.5px;font-weight:800;color:#0A1B33">{t}</div>
      </div>
      <div style="font-size:13.5px;line-height:1.55;color:#5A6B85;margin-top:10px">{d}</div>
    </div>"""

s5 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('People &amp; Permissions')}
  <div style="margin-top:14px">{h1('Nine logins. Nine views. Hard walls between them.', rule=False, size=44)}</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:28px">
    {role_card('shield-user','Admin Panel — CEO','Firm, accounts, vendors, projects, security — the control room.')}
    {role_card('layout-grid','Project Manager','Execution console: approvals, materials, teams, POs.')}
    {role_card('user-cog','Site Engineer','Tasks, hazri support, deliveries, photo proof. Never sees rates.')}
    {role_card('gauge','Machine Operator','Shift timer, fuel requests, logbook. No money screens.')}
    {role_card('landmark','Finance / Accounts','Billing, payments, GST, payroll — inside the firm only.')}
    {role_card('file-check','Auditor','Everything readable, nothing editable. True read-only.')}
    {role_card('activity','CPM Analyst','Money analysis across projects. Numbers in, nothing out.')}
    {role_card('store','Vendor Partner','Own delivery requests only — no firm internals, no other vendors.')}
    {role_card('wrench','Supervisor','Daily site execution: labor, tasks, photos.')}
  </div>
  <div style="display:flex;gap:14px;margin-top:30px">
    <span class="pill">{icon('shield-user',14)} Role-pinned views</span>
    <span class="pill">{icon('eye-off',14)} Pricing hidden from field roles</span>
    <span class="pill">{icon('check-circle',14)} Vendor data isolated per vendor</span>
    <span class="pill">{icon('history',14)} Every action audit-logged</span>
  </div>
</div>
"""
slides.append(wrap(s5))

# ================================================================ 6. PROJECT HUB
s6 = f"""
<div style="position:absolute;inset:0;padding:0;display:flex;align-items:center;gap:0">
  <div style="width:740px;flex:none;margin-left:80px">
    {browser('/app — Project Hub', D+'app-hub.png', 740, 462)}
    <div class="cap" style="margin-top:14px">Six live demo projects — Govt and Private, one firm, one list.</div>
  </div>
  <div style="flex:1;padding:0 74px 0 46px">
    {eyebrow('The House Rule')}
    <div style="margin-top:12px">{h1('One firm, one project, one truth.', rule=False, size=37)}</div>
    <div style="display:flex;flex-direction:column;gap:17px;margin-top:26px">
      {bullet('check-circle','<b>Enter a project</b> and every screen switches to its data — contract value, progress, approvals, money.')}
      {bullet('award','<b>Govt and Private</b> work is badged on every card, so billing formats never get mixed.')}
      {bullet('layers','<b>A GST firm and a Non-GST firm</b> stay fully separate — GST words never appear in the Non-GST books.')}
      {bullet('arrow-right','When one job splits into two scopes, a <b>one-way mirror</b> copies the project across — history intact, no double entry.')}
    </div>
    <div class="card" style="margin-top:24px;display:flex;gap:12px;align-items:flex-start;padding:16px 20px">
      {icon('info',18,'#1E40AF')}
      <div style="font-size:14px;line-height:1.55;color:#5A6B85">Contract values you see are demo data: from <b>₹1.45 Cr</b> school work to a <b>₹182 Cr</b> tower.</div>
    </div>
  </div>
</div>
"""
slides.append(wrap(s6))

# ================================================================ 7. DIVIDER 01
s7 = f"""
<img class="bg" src="{P}crane-city.jpg">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.88) 0%,rgba(10,24,49,.72) 46%,rgba(10,24,49,.55) 100%)"></div>
<div style="position:absolute;left:80px;bottom:78px;max-width:640px">
  <div style="display:flex;align-items:baseline;gap:8px">
    <span style="font-size:62px;font-weight:800;color:#7FB3E8;letter-spacing:-.02em;line-height:1">01</span>
    <span style="font-size:22px;font-weight:700;color:#7FB3E8">/ 05</span>
  </div>
  <div style="font-size:40px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.15;margin-top:14px">The Owner's Control Room.</div>
  <div style="font-size:15px;line-height:1.6;color:#C9D8F0;margin-top:14px;max-width:560px">A separate admin panel where the CEO sets up the firm before the first work order — accounts, vendors, project details, masters and security. Owned by one person, visible to the audit log.</div>
  <div style="margin-top:18px"><span class="pill navy">{icon('building',14,'#9DC1F5')} Admin Panel · separate console, separate URL</span></div>
</div>
"""
slides.append(wrap(s7, "dark-slide"))

# ================================================================ 8. DIVIDER 02
s8 = f"""
<img class="bg" src="{P}pour-site.jpg">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.88) 0%,rgba(10,24,49,.72) 46%,rgba(10,24,49,.52) 100%)"></div>
<div style="position:absolute;left:80px;bottom:66px;max-width:640px">
  <div style="display:flex;align-items:baseline;gap:8px">
    <span style="font-size:62px;font-weight:800;color:#7FB3E8;letter-spacing:-.02em;line-height:1">02</span>
    <span style="font-size:22px;font-weight:700;color:#7FB3E8">/ 05</span>
  </div>
  <div style="font-size:40px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.15;margin-top:14px">Daily Site Operations.</div>
  <div style="font-size:15px;line-height:1.6;color:#C9D8F0;margin-top:14px;max-width:560px">Seven screens that retire the site diary — what the floor does between 8 am and 6 pm, recorded once, on phones, with photos.</div>
  <div style="margin-top:18px"><span class="pill navy">{icon('clipboard-check',14,'#9DC1F5')} Hazri · Tasks · Machines · Diesel · Gate · Petty cash</span></div>
</div>
"""
slides.append(wrap(s8, "dark-slide"))

# ================================================================ 9. ADMIN OVERVIEW
s9 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app?portal=admin — Overview', D+'admin-Overview.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Admin Panel')}
    <div style="margin-top:12px">{h1('Everything that changed, on one screen.', rule=False, size=34)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:24px">
      {bullet('activity','<b>Four live counters</b> — accounts 13/13, projects 6, vendor app access 3/10, audit entries 10+.')}
      {bullet('history','<b>Recent firm activity feed:</b> every sign-in and change, with who and when.')}
      {bullet('bar-chart-3','<b>Access levels strip</b> shows the shape of the firm at a glance.')}
      {bullet('zap','<b>One-tap shortcuts</b> to the four jobs an owner actually does.')}
    </div>
    {callout_plain('<span style="font-weight:800;color:#B45309">Before:</span> a \u201cwho changed what?\u201d call costs an hour. Here the feed answers it in seconds.','megaphone')}
  </div>
</div>
"""
slides.append(wrap(s9))

# ================================================================ 10. TEAM ACCOUNTS
s10 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:48px">
  <div style="width:565px;flex:none">
    {eyebrow('Admin Panel')}
    <div style="margin-top:12px">{h1('Every person: one account, one role, one scope.', rule=False, size=33)}</div>
    <div style="display:flex;flex-direction:column;gap:17px;margin-top:24px">
      {bullet('user-cog','<b>Create, edit or remove team accounts</b> with role and project access in one form.')}
      {bullet('lock','<b>Passwords are hashed;</b> failed attempts lock the account — no brute force.')}
      {bullet('key-round','<b>Reset a password in one click;</b> the change lands in the audit log.')}
      {bullet('fingerprint','<b>Shared logins disappear</b> — the audit trail finally means something.')}
    </div>
    {callout_plain('The owner\u2019s monthly ritual of \u201creset everyone\u2019s password in WhatsApp\u201d ends here.','megaphone')}
  </div>
  <div style="flex:1">
    {browser('/admin — Team Accounts', D+'admin-TeamAccounts.png', 700, 437)}
  </div>
</div>
"""
slides.append(wrap(s10))

# ================================================================ 11. VENDOR ACCESS
s11 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:50px">
  <div style="width:745px;flex:none">
    {browser('/admin — Vendor Access', D+'admin-VendorAccess.png', 745, 465)}
  </div>
  <div style="flex:1">
    {eyebrow('Admin Panel')}
    <div style="margin-top:12px">{h1('Vendors get an app login, not a phone call.', rule=True, size=34)}</div>
    <div style="display:flex;flex-direction:column;gap:17px;margin-top:22px">
      {bullet('user-plus','<b>Grant a Vendor App login in two minutes</b> — username plus a temporary password the vendor changes on first sign-in.')}
      {bullet('ban','<b>Reset or revoke instantly;</b> revocation is audit-logged and immediate.')}
      {bullet('eye','<b>A vendor sees only their own delivery requests</b> — never firm internals, never another vendor.')}
    </div>
    {callout_plain('Onboarding a new TMT supplier before tomorrow\u2019s pour: done from this screen, tonight.','zap')}
  </div>
</div>
"""
slides.append(wrap(s11))

# ================================================================ 12. PAPERS & LOCKS
s12 = f"""
<div style="position:absolute;inset:0;padding:44px 80px;display:flex;gap:44px">
  <div style="width:580px;flex:none;display:flex;flex-direction:column;gap:16px">
    {browser('/admin — Firm Details', D+'admin-FirmDetails.png', 580, 362)}
    {browser('/admin — Security', D+'admin-Security.png', 580, 362)}
  </div>
  <div style="flex:1;padding-top:26px">
    {eyebrow('Admin Panel')}
    <div style="margin-top:12px">{h1('The papers and the locks.', rule=True, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:17px;margin-top:24px">
      {bullet('building','<b>Firm identity:</b> name, GSTIN/PAN, state, address — feeds every GST-format bill.')}
      {bullet('folder','<b>Project details:</b> client, contract value, dates, Govt/Private status — the metadata every report inherits.')}
      {bullet('sliders','<b>Masters &amp; Requirements:</b> materials, machinery, units and rate heads the whole firm shares.')}
      {bullet('shield','<b>Security policy:</b> signed sessions that expire in 12 hours, hashed passwords, lockout after failed attempts.')}
    </div>
    <div style="display:flex;gap:14px;margin-top:24px">
      <span class="pill">{icon('badge-check',14)} IT Act-ready audit log</span>
      <span class="pill mint">{icon('shield',14)} DPDP-conscious data handling</span>
    </div>
  </div>
</div>
"""
slides.append(wrap(s12))

# ================================================================ 13. DASHBOARD
s13 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — Dashboard · Ishwar Demo Project', D+'dashboard.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Daily Operations')}
    <div style="margin-top:12px">{h1('The 8:30 am answer.', rule=True, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:15px;margin-top:22px">
      {bullet('file-text','Contract value, last-7-day spend and receipts, pending approvals — <b>four numbers</b> before the first chai.')}
      {bullet('landmark','<b>Cash position:</b> bank, receivables, payables, free cash in one strip.')}
      {bullet('gauge','<b>Machine status:</b> running / idle / maintenance, with fuel flags from the last 7 days.')}
      {bullet('calendar','<b>Upcoming deadlines and today-at-the-site:</b> workers present, hours logged, requests pending.')}
    </div>
    <div style="margin-top:22px">{callout_signal('Owners stop phoning the site for numbers. The site pushes them by <span class="orb">8:30</span>.')}</div>
  </div>
</div>
"""
slides.append(wrap(s13))

# ================================================================ 14. APPROVALS QUEUE
s14 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:48px">
  <div style="width:565px;flex:none">
    {eyebrow('Daily Operations')}
    <div style="margin-top:12px">{h1('Every rupee asks once.', rule=True, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:17px;margin-top:24px">
      {bullet('clipboard-check','Material requests, petty cash, fuel — <b>one queue</b> with who, which project, how much, and photos attached.')}
      {bullet('check-circle','<b>Approve or reject from the phone;</b> the decision and reason are recorded.')}
      {bullet('file-text','<b>Nothing moves money</b> without a decision trail — including the owner\u2019s own entries.')}
    </div>
    <div style="margin-top:22px">{callout_signal('A <span class="orb">₹48,000</span> diesel top-up approved on site evidence, not on a missed call.')}</div>
  </div>
  <div style="flex:1">
    {browser('/app — Approvals Queue', D+'approvals-queue.png', 700, 437)}
  </div>
</div>
"""
slides.append(wrap(s14))

# ================================================================ 15. WORKBOOK + BROADCAST
s15 = f"""
<div style="position:absolute;inset:0;padding:46px 80px">
  <div style="display:flex;gap:60px">
    <div style="width:600px;flex:none">
      {eyebrow('Daily Operations')}
      <div style="margin-top:12px">{h1('The day, written once — then pushed to phones.', rule=True, size=33)}</div>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;gap:12px;padding-top:4px;border-left:1px solid #E5EAF2;padding-left:40px">
      <div style="font-size:14.5px;line-height:1.55;color:#5A6B85"><b>The Daily Workbook</b> logs manpower, progress, weather, visitors and incidents in one entry — the site diary, searchable forever.</div>
      <div style="font-size:14.5px;line-height:1.55;color:#5A6B85"><b>Task Broadcast</b> sends work to the right engineer or manager with due date and priority; completion comes back with a mandatory photo.</div>
    </div>
  </div>
  <div style="display:flex;gap:24px;margin-top:26px">
    <div style="flex:1">
      {browser('/app — Daily Workbook', D+'daily-workbook.png', 653, 408)}
      <div class="cap" style="margin-top:12px">One form replaces the paper site diary — every field dated, project-tagged and searchable forever.</div>
    </div>
    <div style="flex:1">
      {browser('/app — Task Broadcast', D+'broadcast-tasks.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Work lands on the right phone with due date and priority; the completion photo closes the loop.</div>
    </div>
  </div>
  <div style="display:flex;gap:14px;margin-top:22px;justify-content:center">
    <span class="pill">One entry, many reports</span>
    <span class="pill">Photo-proof completion</span>
    <span class="pill">Overdue tasks surface themselves</span>
  </div>
</div>
"""
slides.append(wrap(s15))

# ================================================================ 16. HAZRI
s16 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — Labor &amp; Mistri Hazri', D+'labor-attendance.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Daily Operations')}
    <div style="margin-top:12px">{h1('Hazri that feeds the wage bill.', rule=True, size=34)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('users','<b>Mark gangs and mistries in minutes</b> — per-shift counts, not a paper roll call.')}
      {bullet('badge-check','<b>Supervisor marks, manager verifies;</b> corrections are logged, not erased.')}
      {bullet('wallet','Counts flow straight into <b>wage preparation and the daily workbook</b>.')}
    </div>
    <div style="margin-top:22px">{callout_signal('Honest hazri is the cheapest audit there is: ghost attendance dies the day the roll goes digital.')}</div>
  </div>
</div>
"""
slides.append(wrap(s16))

# ================================================================ 17. MACHINERY LOGBOOK
s17 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:48px">
  <div style="width:565px;flex:none">
    {eyebrow('Daily Operations')}
    <div style="margin-top:12px">{h1('Diesel that answers for itself.', rule=True, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('gauge','<b>Every machine logs hours run, fuel filled and idle time</b> — per shift, per site.')}
      {bullet('fuel','<b>Fuel-variance flags</b> burn that doesn\u2019t match hours — the quiet leak becomes loud.')}
      {bullet('wrench','<b>Maintenance dues and breakdowns tracked;</b> machine status lands on the dashboard.')}
    </div>
    <div style="margin-top:22px">{callout_signal('One JCB burning <span class="orb">6 L/hr</span> extra reads as <span class="orb">₹34,000</span> a month at demo rates — the flag catches it in week one.')}</div>
  </div>
  <div style="flex:1">
    {browser('/app — Machinery Logbook', D+'machinery-logbook.png', 700, 437)}
  </div>
</div>
"""
slides.append(wrap(s17))

# ================================================================ 18. GATE CHECKPOINT
def col_intro(t):
    return f'<div style="font-size:14.5px;line-height:1.6;color:#5A6B85">{t}</div>'

s18 = f"""
<div style="position:absolute;inset:0;padding:48px 80px">
  {eyebrow('Daily Operations')}
  <div style="margin-top:12px">{h1('The gate is now a checkpoint.', rule=False, size=44)}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:22px;padding-bottom:20px;border-bottom:1px solid #E5EAF2">
    {col_intro('<b>Requests become approvals,</b> approvals become dispatches, dispatches become gate entries with weighbridge weight and photos.')}
    {col_intro('<b>The Gate &amp; Weighbridge Log</b> records every vehicle in and out — no more \u201capprox 2 brass\u201d.')}
    {col_intro('<b>Receipt with photos closes the loop;</b> shortage is a same-day flag, not a March discovery.')}
  </div>
  <div style="display:flex;gap:24px;margin-top:22px">
    <div style="flex:1">
      {browser('/app — Material Receipt &amp; Issue', D+'material-requests.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Request → approval → dispatch → receipt, with photos attached at every step.</div>
    </div>
    <div style="flex:1">
      {browser('/app — Gate &amp; Weighbridge Log', D+'gate-register.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Vehicle, driver, time and weighbridge weight for every entry and exit at the gate.</div>
    </div>
  </div>
  <div style="display:flex;gap:14px;margin-top:20px;justify-content:center">
    <span class="pill">Vehicle · driver · photos · weight</span>
    <span class="pill">Shortage flagged same day</span>
  </div>
</div>
"""
slides.append(wrap(s18))

# ================================================================ 19. PETTY CASH
s19 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — Site Petty Cash', D+'site-petty-cash.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Daily Operations')}
    <div style="margin-top:12px">{h1('Small spends, honest books.', rule=True, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('camera','<b>Every site expense</b> — chai to transporter — photographed, categorised, approved.')}
      {bullet('contrast','<b>Running category totals;</b> the month never hides a leak in \u201cmisc\u201d.')}
      {bullet('repeat','<b>Feeds project P&amp;L automatically;</b> no shoebox of slips at month-end.')}
    </div>
    <div style="margin-top:22px">{callout_signal('<span class="orb">₹2,000</span> a day of loose spend is <span class="orb">₹6 lakh</span> a year. This screen is where it gets seen.')}</div>
  </div>
</div>
"""
slides.append(wrap(s19))

# ================================================================ 20. DIVIDER 03
s20 = f"""
<img class="bg" src="{P}pour-screed.jpg">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.90) 0%,rgba(10,24,49,.74) 46%,rgba(10,24,49,.58) 100%)"></div>
<div style="position:absolute;left:80px;bottom:64px;max-width:760px">
  <div style="display:flex;align-items:center;gap:12px">
    <span style="font-size:12.5px;font-weight:800;letter-spacing:.22em;color:#7FB0E8">SECTION 03 / 05</span>
    <span style="display:inline-flex;gap:5px;margin-left:8px">
      <span style="width:22px;height:4px;border-radius:2px;background:rgba(255,255,255,.25)"></span>
      <span style="width:22px;height:4px;border-radius:2px;background:rgba(255,255,255,.25)"></span>
      <span style="width:22px;height:4px;border-radius:2px;background:#38BDF8"></span>
      <span style="width:22px;height:4px;border-radius:2px;background:rgba(255,255,255,.25)"></span>
      <span style="width:22px;height:4px;border-radius:2px;background:rgba(255,255,255,.25)"></span>
    </span>
  </div>
  <div style="font-size:34px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.15;margin-top:12px">From Indent to <span style="color:#7FB3E8">Invoices.</span></div>
  <div style="font-size:15px;line-height:1.6;color:#C9D8F0;margin-top:12px;max-width:620px">One unbroken thread: request, rate contract, PO, gate weight, GRN, invoice match, payment. Every link carries proof, so the money side stops guessing.</div>
  <div style="display:flex;gap:10px;margin-top:18px">
    <span class="pill navy">Vendors</span><span class="pill navy">POs</span><span class="pill navy">GRN</span><span class="pill navy">Invoices</span><span class="pill navy">Payments</span>
  </div>
</div>
"""
slides.append(wrap(s20, "dark-slide"))

# ================================================================ 21. VENDOR MASTER + RATE CONTRACTS
s21 = f"""
<div style="position:absolute;inset:0;padding:48px 80px">
  {eyebrow('Procurement')}
  <div style="margin-top:12px">{h1('Rate contracts, remembered.', rule=False, size=44)}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:22px;padding-bottom:20px;border-bottom:1px solid #E5EAF2">
    {col_intro('<b>The vendor master</b> keeps GSTIN, terms, categories and history for every supplier and transporter.')}
    {col_intro('<b>Rate contracts</b> fix prices per material and period — the site cannot overpay in a hurry.')}
    {col_intro('<b>POs are issued from approved requests,</b> so purchase always traces back to a site need.')}
  </div>
  <div style="display:flex;gap:24px;margin-top:22px">
    <div style="flex:1">
      {browser('/app — Vendor Master Directory', D+'vendor-directory.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Every supplier and transporter on one card — searchable by material, category or name.</div>
    </div>
    <div style="flex:1">
      {browser('/app — Rate Contracts &amp; POs', D+'purchase-orders.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Contract rates per material and period, with live POs raised against approved requests.</div>
    </div>
  </div>
  <div style="display:flex;gap:14px;margin-top:20px;justify-content:center">
    <span class="pill">Vendor history at hand</span>
    <span class="pill">Contract rates enforced</span>
    <span class="pill">PO from request, not memory</span>
  </div>
</div>
"""
slides.append(wrap(s21))

# ================================================================ 22. GRN
s22 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — GRN &amp; 3-Way Matching', D+'grn-matching.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Procurement')}
    <div style="margin-top:12px">{h1('Ghost deliveries, stopped at the door.', rule=True, size=34)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('git-compare','<b>Three-way match:</b> Purchase Order vs gate weighbridge entry vs Goods Received Note.')}
      {bullet('truck','<b>Quantity booked = quantity that actually crossed the gate</b> — with photos of the truck and material.')}
      {bullet('bell','<b>Mismatch is a same-day flag</b> with names on it.')}
    </div>
    <div style="margin-top:22px">{callout_signal('The March surprise — booked-but-never-arrived material — becomes a Tuesday-morning alert.')}</div>
  </div>
</div>
"""
slides.append(wrap(s22))

# ================================================================ 23. INVOICES + PAYMENTS
s23 = f"""
<div style="position:absolute;inset:0;padding:48px 80px">
  {eyebrow('Procurement')}
  <div style="margin-top:12px">{h1('Pay against proof, not against pressure.', rule=False, size=44)}</div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:22px;padding-bottom:20px;border-bottom:1px solid #E5EAF2">
    {col_intro('<b>A vendor invoice is matched to its PO and GRN</b> before it can enter the payment queue.')}
    {col_intro('<b>Payments run on schedule</b> with status — prepared, approved, paid — and TDS is handled at the line.')}
    {col_intro('<b>No double payment, no early payment without papers,</b> no \u201cthe invoice is on WhatsApp somewhere\u201d.')}
  </div>
  <div style="display:flex;gap:24px;margin-top:22px">
    <div style="flex:1">
      {browser('/app — Vendor Invoices &amp; Matching', D+'vendor-invoices.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Invoice vs PO vs GRN, line by line — mismatches never reach the payment queue.</div>
    </div>
    <div style="flex:1">
      {browser('/app — Vendor Payment Management', D+'vendor-payments.png', 653, 408)}
      <div class="cap" style="margin-top:12px">Scheduled runs with prepared / approved / paid status and TDS handled per line.</div>
    </div>
  </div>
  <div style="display:flex;gap:14px;margin-top:20px;justify-content:center">
    <span class="pill">PO → GRN → invoice → payment</span>
    <span class="pill">TDS per line</span>
    <span class="pill">Aging per vendor</span>
  </div>
</div>
"""
slides.append(wrap(s23))

# ================================================================ 24. RA BILLS
s24 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:48px">
  <div style="width:565px;flex:none">
    {eyebrow('Client Billing &amp; Vasuli')}
    <div style="margin-top:12px">{h1('RA bills in the client\u2019s format — and the chase, measured.', rule=True, size=33)}</div>
    <div style="display:flex;flex-direction:column;gap:15px;margin-top:22px">
      {bullet('file-text','<b>Running-account bills</b> generated in GST format for private clients and the format govt departments expect.')}
      {bullet('calendar','<b>Receivables aging:</b> who owes what, since when, in buckets — vasuli becomes a number, not a hope.')}
      {bullet('briefcase','<b>Govt File Movement Tracker</b> knows which desk holds which file — follow-ups stop being guesswork.')}
      {bullet('lock','<b>Retention money and EMD</b> live in their own vault with release dates.')}
    </div>
    <div style="margin-top:22px">{callout_signal('A <span class="orb">₹96 Cr</span> highway package with <span class="orb">40%</span> progress knows exactly how much is billed, received and stuck.')}</div>
  </div>
  <div style="flex:1">
    {browser('/app — RA Bills &amp; Invoices (GST Format)', D+'client-invoices.png', 700, 437)}
  </div>
</div>
"""
slides.append(wrap(s24))

# ================================================================ 25. PROJECT P&L
s25 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — Project-wise P&amp;L (ex-GST)', D+'pnl.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Finance &amp; Accounting')}
    <div style="margin-top:12px">{h1('Profit per project — a number, not a feeling.', rule=True, size=34)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('table','<b>Project-wise P&amp;L</b> computed ex-GST from the same daily entries — no separate accounting layer to reconcile.')}
      {bullet('bar-chart-3','<b>WIP tracker</b> values work in progress the way the CA will.')}
      {bullet('piggy','<b>Advances, EMD and deposits tracked</b> with their own dates; scrap and waste income recorded instead of ignored.')}
    </div>
    <div style="margin-top:22px">{callout_signal('Demo firm portfolio: <span class="orb">₹344.8 Cr</span> across six projects — each one knows its own margin today, not in March.')}</div>
  </div>
</div>
"""
slides.append(wrap(s25))

# ================================================================ 26. DIVIDER 04
s26 = f"""
<img class="bg" src="{P}desk-compliance.jpg">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.90) 0%,rgba(10,24,49,.74) 46%,rgba(10,24,49,.58) 100%)"></div>
<div style="position:absolute;left:80px;bottom:84px;max-width:700px">
  <div style="display:flex;align-items:center;gap:14px">
    <span style="width:56px;height:4px;border-radius:2px;background:#38BDF8"></span>
    <span style="font-size:12.5px;font-weight:800;letter-spacing:.22em;color:#7FB0E8">CHAPTER 04 / 05</span>
  </div>
  <div style="font-size:56px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.12;margin-top:16px">Compliance &amp; Reports.</div>
  <div style="font-size:15.5px;line-height:1.6;color:#C9D8F0;margin-top:14px;max-width:600px">The CA stops chasing registers. The firm stops paying late fees and unclaimed-ITC taxes. Filing day becomes a review day.</div>
  <div style="margin-top:18px"><span class="pill navy">GSTR-1 · 3B · 9 · ITC · TDS · MIS</span></div>
</div>
<div style="position:absolute;right:60px;bottom:-40px;font-size:220px;font-weight:800;color:rgba(255,255,255,.07);letter-spacing:-.02em;line-height:1">04</div>
"""
slides.append(wrap(s26, "dark-slide"))

# ================================================================ 27. GST FILING
s27 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:44px">
  <div style="width:755px;flex:none">
    {browser('/app — GST Filing (GSTR-1, 3B, 9)', D+'gst-filing.png', 755, 471)}
  </div>
  <div style="flex:1">
    {eyebrow('Tax &amp; Compliance')}
    <div style="margin-top:12px">{h1('GST that <span class="blue">files itself.</span>', rule=False, size=40)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:24px">
      {bullet('file-text','<b>GSTR-1, 3B and 9</b> prepared from the billing you already did — figures reconcile because they come from one ledger.')}
      {bullet('book-open','<b>ITC Reconciliation Register</b> catches vendors who took payment but never filed — the most common silent loss in contracting.')}
      {bullet('landmark','<b>TDS register:</b> deducted, payable, certificate received — in one view.')}
      {bullet('calendar','<b>Tax calendar</b> with due dates; nothing is remembered over WhatsApp.')}
    </div>
    <div style="margin-top:22px">{callout_plain('Unclaimed ITC is <span style="font-weight:800;color:#B45309">money already spent</span>. This register exists to claim it back.','piggy')}</div>
  </div>
</div>
"""
slides.append(wrap(s27))

# ================================================================ 28. BANK + PAYROLL
s28 = f"""
<div style="position:absolute;inset:0;padding:48px 80px">
  {eyebrow('Finance &amp; Accounting')}
  <div style="margin-top:12px">{h1('Cash, salaries and EMIs — the quiet month-end jobs, <span class="blue">done early.</span>', rule=False, size=38)}</div>
  <div style="display:flex;gap:24px;margin-top:24px">
    <div style="flex:1">
      {browser('/app — Bank &amp; Cash Management', D+'bank-cash.png', 653, 408)}
    </div>
    <div style="flex:1">
      {browser('/app — Staff Payroll', D+'payroll.png', 653, 408)}
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:24px">
    <div class="bullet"><div class="ichip sm">{icon('landmark',17)}</div><p style="font-size:14.5px"><b>Bank and cash management</b> keeps every account visible with reconciliation-ready entries.</p></div>
    <div class="bullet"><div class="ichip sm">{icon('briefcase',17)}</div><p style="font-size:14.5px"><b>Staff payroll</b> runs from the same attendance and masters — no spreadsheet merge in the last week.</p></div>
    <div class="bullet"><div class="ichip sm">{icon('refresh-cw',17)}</div><p style="font-size:14.5px"><b>Loans and the EMI calendar</b> put every due date ahead of time, with alerts.</p></div>
  </div>
  <div style="display:flex;gap:14px;margin-top:22px">
    <span class="pill">Reconcile-ready</span>
    <span class="pill">Attendance-fed payroll</span>
    <span class="pill amber">EMI alerts</span>
  </div>
</div>
"""
slides.append(wrap(s28))

# ================================================================ 29. MIS REPORTS
s29 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:48px">
  <div style="width:565px;flex:none">
    {eyebrow('Reports &amp; Analytics')}
    <div style="margin-top:12px">{h1('Reports the boss <span class="blue">actually reads.</span>', rule=False, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:15px;margin-top:24px">
      <div style="display:flex;gap:16px"><div style="font-size:13px;font-weight:800;color:#1E40AF;padding-top:4px">01</div><p style="font-size:14.5px;line-height:1.55;color:#5A6B85"><b>Executive MIS:</b> one page per project and one for the firm — trend, not trivia.</p></div>
      <div style="display:flex;gap:16px"><div style="font-size:13px;font-weight:800;color:#1E40AF;padding-top:4px">02</div><p style="font-size:14.5px;line-height:1.55;color:#5A6B85">All financial and all operational reports are <b>filterable,</b> not fixed templates.</p></div>
      <div style="display:flex;gap:16px"><div style="font-size:13px;font-weight:800;color:#1E40AF;padding-top:4px">03</div><p style="font-size:14.5px;line-height:1.55;color:#5A6B85"><b>Export Center:</b> Excel and PDF for the CA, the bank and the client\u2019s engineer.</p></div>
      <div style="display:flex;gap:16px"><div style="font-size:13px;font-weight:800;color:#1E40AF;padding-top:4px">04</div><p style="font-size:14.5px;line-height:1.55;color:#5A6B85">Project Report PPTs are <b>generated automatically</b> for reviews and tenders.</p></div>
    </div>
    <div style="margin-top:26px">{callout_navy('The Sunday-night report becomes a <b>Monday-morning download.</b>')}</div>
  </div>
  <div style="flex:1">
    {browser('/app — Executive MIS Reports', D+'reports-mis.png', 700, 437)}
  </div>
</div>
"""
slides.append(wrap(s29))

# ================================================================ 30. DIVIDER 05
s30 = f"""
<img class="bg" src="{P}engineer-app.png">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.90) 0%,rgba(10,24,49,.72) 46%,rgba(10,24,49,.52) 100%)"></div>
<div style="position:absolute;right:40px;top:-30px;font-size:200px;font-weight:800;color:rgba(255,255,255,.08);letter-spacing:-.02em;line-height:1">05</div>
<div style="position:absolute;left:80px;bottom:70px;max-width:720px">
  <div style="display:flex;align-items:center;gap:14px">
    <span style="width:56px;height:4px;border-radius:2px;background:#38BDF8"></span>
    <span style="font-size:12.5px;font-weight:800;letter-spacing:.22em;color:#7FB0E8">CHAPTER 05 / 05</span>
  </div>
  <div style="font-size:50px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.14;margin-top:16px">Every team gets its own app.</div>
  <div style="font-size:15.5px;line-height:1.6;color:#C9D8F0;margin-top:14px;max-width:640px">Nine doors, one per person. Each installs on the phone from its own sign-in page — own icon, own name, bottom-tab navigation. No app store, no install link to lose.</div>
  <div style="display:flex;gap:10px;margin-top:18px">
    <span class="pill navy">Android &amp; iPhone</span>
    <span class="pill navy">Bottom tabs, thumb-sized</span>
    <span class="pill navy">EN · हिं · मरा</span>
  </div>
</div>
"""
slides.append(wrap(s30, "dark-slide"))

# ================================================================ 31. ENGINEER APP
def phone_caption(img, w, cap):
    return f'<div style="display:flex;flex-direction:column;align-items:center">{phone(img, w)}<div class="cap" style="margin-top:12px">{cap}</div></div>'

s31 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:56px">
  <div style="display:flex;gap:26px;flex:none">
    {phone_caption(M+'m-engineer-home.png', 252, 'Home — deliveries &amp; today\u2019s tasks')}
    {phone_caption(M+'m-engineer-workbook.png', 252, 'Workbook — the day in one entry')}
  </div>
  <div style="flex:1">
    {eyebrow('Field App')}
    <div style="margin-top:12px">{h1('The engineer\u2019s phone: <span class="blue">trucks, tasks, proof.</span>', rule=False, size=33)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('truck','<b>Incoming deliveries</b> with vehicle, driver and ETA — receive with a photo against the request.')}
      {bullet('camera','<b>Today\u2019s tasks</b> with due time and priority; completion demands a photo, so proof is never optional.')}
      {bullet('git-compare','<b>Requests tab</b> tracks what was asked, received and pending.')}
      {bullet('eye-off','<b>Rates and pricing are never rendered on this app</b> — the field sees work, not money.')}
    </div>
    <div style="display:flex;gap:12px;margin-top:22px">
      <span class="pill">Bottom tabs</span>
      <span class="pill amber">Photo-proof mandatory</span>
      <span class="pill">No pricing shown</span>
    </div>
  </div>
</div>
"""
slides.append(wrap(s31))

# ================================================================ 32. OPERATOR APP
s32 = f"""
<div style="position:absolute;inset:0;padding:0 80px;display:flex;align-items:center;gap:56px">
  <div style="width:565px;flex:none">
    {eyebrow('Machine App')}
    <div style="margin-top:12px">{h1('The machine\u2019s shift, <span class="blue">on one screen.</span>', rule=False, size=36)}</div>
    <div style="display:flex;flex-direction:column;gap:14px;margin-top:24px">
      {qbullet('<b>Start shift</b> starts the timer; the admin panel sees running hours live.')}
      {qbullet('<b>Request fuel</b> goes for approval — the fill is logged against the machine.')}
      {qbullet('<b>Report breakdown</b> pauses the timer, so idle time is recorded, not guessed.')}
      {qbullet('<b>Logbook tab</b> keeps the machine\u2019s own history — hours, diesel, flags.')}
    </div>
    <div style="display:flex;gap:12px;margin-top:24px">
      <span class="pill">Timer-driven hours</span>
      <span class="pill amber">Fuel with approval</span>
      <span class="pill">Idle time recorded</span>
    </div>
  </div>
  <div style="display:flex;gap:26px;flex:1;justify-content:flex-end">
    {phone_caption(M+'m-operator-shift-running.png', 252, 'Shift — timer, fuel, breakdowns')}
    {phone_caption(M+'m-operator-shift.png', 252, 'Machine — JCB-04 ready')}
  </div>
</div>
"""
slides.append(wrap(s32))

# ================================================================ 33. MANAGER + VENDOR
s33 = f"""
<div style="position:absolute;inset:0;padding:46px 80px">
  {eyebrow('On the Phone')}
  <div style="margin-top:12px">{h1('Approvals in the pocket. <span class="blue">Suppliers on their own app.</span>', rule=False, size=36)}</div>
  <div style="display:flex;gap:34px;margin-top:26px;align-items:flex-start">
    {phone_caption(M+'m-manager-home.png', 232, 'Manager — approvals &amp; team tasks')}
    {phone_caption(M+'m-vendor-requests.png', 232, 'Vendor — new delivery request')}
    {phone_caption(M+'m-vendor-dispatch.png', 232, 'Vendor — accept &amp; dispatch')}
    <div style="flex:1;padding-top:56px">
      <p style="font-size:14.5px;line-height:1.6;color:#5A6B85"><b>The manager</b> checks in from site, sees team tasks and overdue work, and clears approvals between meetings — Home, Approvals, Materials, Attendance in bottom tabs.</p>
      <p style="font-size:14.5px;line-height:1.6;color:#5A6B85;margin-top:16px"><b>The vendor's app</b> shows only their requests: accept, dispatch with vehicle and photos, history. No firm internals, no other vendors, ever.</p>
      <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">
        <span class="pill">5-tab manager app</span>
        <span class="pill">Vendor-isolated data</span>
        <span class="pill amber">Dispatch photo trail</span>
      </div>
    </div>
  </div>
</div>
"""
slides.append(wrap(s33))

# ================================================================ 34. ANALYST + AUDITOR
s34 = f"""
<div style="position:absolute;inset:0;padding:46px 80px;display:flex;gap:44px">
  <div style="width:700px;flex:none">
    {browser('/login/analyst → Reports &amp; Analysis', D+'analyst-console.png', 632, 395)}
    <div style="display:flex;gap:20px;align-items:flex-start;margin-top:14px">
      <div style="width:452px">
        {browser('/app — Auditor view', D+'auditor-desktop.png', 452, 282)}
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;padding-top:6px">
        <span class="pill">{icon('activity',14)} Analyst = numbers only</span>
        <span class="pill">{icon('eye',14)} Auditor = read-only by design</span>
        <span class="pill amber">{icon('landmark',14)} Finance = scoped power</span>
      </div>
    </div>
  </div>
  <div style="flex:1;padding-top:60px">
    {eyebrow('Read-Only Portals')}
    <div style="margin-top:12px">{h1('People who must see everything — <span class="blue">and change nothing.</span>', rule=False, size=31)}</div>
    <div style="display:flex;flex-direction:column;gap:16px;margin-top:22px">
      {bullet('activity','<b>CPM Analyst:</b> monetary analysis across one project, several, or the whole firm — billing, receipts, outstanding, vendor spend, P&amp;L trends.')}
      {bullet('eye','<b>Auditor:</b> full read access to records and money trail; edit and delete do not exist for this role.')}
      {bullet('landmark','<b>Finance</b> runs billing, payments and GST with the same walls — powerful inside the ledger, blind to what it shouldn\u2019t touch.')}
    </div>
  </div>
</div>
"""
slides.append(wrap(s34))

# ================================================================ 35. TRUST
def trust_card(ic, t, d):
    return f"""<div class="card" style="padding:24px 26px">
      <div class="ichip">{icon(ic,20)}</div>
      <div style="font-size:18px;font-weight:800;color:#0A1B33;margin-top:14px">{t}</div>
      <div style="font-size:14px;line-height:1.55;color:#5A6B85;margin-top:8px">{d}</div>
    </div>"""

s35 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('Trust')}
  <div style="margin-top:14px">{h1('Locked by design, <span class="blue">proven by log.</span>', rule=False, size=42)}</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:30px">
    {trust_card('history','Audit log on everything','Every create, edit, approval and sign-in is recorded with <b>who and when</b> — visible in the Admin Panel.')}
    {trust_card('shield','Role walls','Field apps never render rates; vendors see only their own thread; <b>auditors cannot edit.</b>')}
    {trust_card('key-round','Sessions that expire','Signed tokens valid 12 hours; passwords hashed; <b>accounts lock</b> after repeated failures.')}
    {trust_card('crosshair','Photo &amp; GPS proof','Task completion and material receipts carry photos; where permitted, <b>location and timestamp</b>.')}
    {trust_card('building','Firm isolation','A GST firm and a Non-GST firm never share a screen; a mirrored project <b>copies one way only</b>.')}
    {trust_card('cloud','Your data, your server','Deployed on your cloud (Vercel + Neon) with your keys — <b>exportable any time</b>.')}
  </div>
  <div class="fnote" style="margin-top:26px">{icon('check-circle',15,'#16A34A')} Screenshots in this deck come from a live demo build where every one of these was exercised.</div>
</div>
"""
slides.append(wrap(s35))

# ================================================================ 36. WHAT CHANGES TABLE
rows = [
    ("users","Morning hazri, 90 workers","45 min roll call, then re-typed into wage sheet","4 min on phones, <b>wage sheet ready</b>","≈ 40 min every morning"),
    ("fuel","Diesel check","Monthly guess from two notebooks","Same-day variance flags per machine","Fuel leak caught in week one"),
    ("archive","Material entry","Chowkidar note + ledger + call","Gate weight, photos, GRN — one flow","Shortage flagged same day"),
    ("activity","Project P&amp;L","3 weeks after month end","Live, per project, ex-GST","Decisions on today\u2019s numbers"),
    ("file-text","GST prep","2 days before due date, chasing bills","Registers ready, ITC reconciled","Filing day = review day"),
    ("presentation","Site report","Sunday night, from memory","Auto PPT + MIS, one click","The weekend back."),
]
trows = ""
for i,(ic,job,today,withde,cp) in enumerate(rows):
    bg = "#FFFFFF" if i % 2 == 0 else "#F2F6FD"
    trows += f"""
    <tr style="background:{bg}">
      <td style="padding:0 18px"><div style="display:flex;gap:10px;align-items:center">{icon(ic,16,'#1E40AF')}<span style="font-size:14px;font-weight:800;color:#0A1B33">{job}</span></div></td>
      <td style="font-size:13.5px;color:#64748B">{today}</td>
      <td style="font-size:13.5px;color:#33415C">{withde}</td>
      <td><div style="display:flex;gap:9px;align-items:center">{icon('check-circle',15,'#16A34A')}<span style="font-size:13.5px;font-weight:700;color:#1E40AF">{cp}</span></div></td>
    </tr>"""

s36 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('What Changes')}
  <div style="margin-top:14px">{h1('Where the hours — and the rupees — <span class="blue">come back.</span>', rule=False, size=40)}</div>
  <div class="card" style="margin-top:26px;overflow:hidden;border-radius:14px">
    <table style="width:100%;border-collapse:collapse">
      <thead>
        <tr style="background:#0E2148">
          <th style="text-align:left;padding:15px 18px;font-size:13.5px;font-weight:800;color:#fff">The job</th>
          <th style="text-align:left;padding:15px 18px;font-size:13.5px;font-weight:800;color:#fff">Today (paper &amp; WhatsApp)</th>
          <th style="text-align:left;padding:15px 18px;font-size:13.5px;font-weight:800;color:#fff">With DE-CPM</th>
          <th style="text-align:left;padding:15px 18px;font-size:13.5px;font-weight:800;color:#fff">What comes back</th>
        </tr>
      </thead>
      <tbody>{trows}</tbody>
    </table>
  </div>
  <div class="fnote" style="margin-top:20px">{icon('info',14,'#64748B')} Figures are from the running demo, calibrated to your volumes at rollout.</div>
</div>
"""
slides.append(wrap(s36))

# ================================================================ 37. GETTING STARTED
def tl_card(pill_txt, amber, t, d):
    pbg, pbc, ptc = ("#FDF6EC","#F6E3C6","#B45309") if amber else ("#EFF4FF","#DBE7FE","#1E40AF")
    return f"""<div class="card" style="padding:20px 22px;flex:1">
      <span style="display:inline-block;padding:6px 13px;border-radius:999px;background:{pbg};border:1px solid {pbc};font-size:11px;font-weight:800;letter-spacing:.16em;color:{ptc}">{pill_txt}</span>
      <div style="font-size:18px;font-weight:800;color:#0A1B33;margin-top:12px">{t}</div>
      <div style="font-size:13.5px;line-height:1.55;color:#5A6B85;margin-top:7px">{d}</div>
    </div>"""

s37 = f"""
<div style="position:absolute;inset:0;padding:52px 80px">
  {eyebrow('Getting Started')}
  <div style="margin-top:14px">{h1('Live in <span class="blue">days, not quarters.</span>', rule=False, size=42)}</div>
  <div style="position:relative;margin-top:30px">
    <div style="position:absolute;top:9px;left:10px;right:10px;height:2px;background:#E5EAF2"></div>
    <div style="display:flex;gap:22px">
      <div style="flex:1;display:flex;flex-direction:column;align-items:center;position:relative"><div style="width:20px;height:20px;border-radius:50%;background:#1E40AF;border:4px solid #BFDBFE;position:relative"></div></div>
      <div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="width:20px;height:20px;border-radius:50%;background:#1E40AF;border:4px solid #BFDBFE"></div></div>
      <div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="width:20px;height:20px;border-radius:50%;background:#1E40AF;border:4px solid #BFDBFE"></div></div>
      <div style="flex:1;display:flex;flex-direction:column;align-items:center"><div style="width:20px;height:20px;border-radius:50%;background:#B45309;border:4px solid #F6E3C6"></div></div>
    </div>
  </div>
  <div style="display:flex;gap:22px;margin-top:20px">
    {tl_card('DAY 1', False, 'Firm &amp; people', 'Firm details, team accounts, roles and project scopes created with the owner.')}
    {tl_card('DAY 2', False, 'Vendors &amp; projects', 'Vendor master, rate contracts and live projects imported; vendor app logins issued.')}
    {tl_card('DAY 3', False, 'Site go-live', 'One walkthrough per team in EN / मराठी / हिंदी; first hazri and first dispatch happen on the app.')}
    {tl_card('WEEK 2', True, 'Reports tuned', 'MIS, P&amp;L views and export formats adjusted to how the CA and client read numbers.')}
  </div>
  <div class="card" style="margin-top:56px;display:flex;align-items:center;padding:22px 30px;gap:26px">
    <div style="display:flex;align-items:center;gap:12px;flex:none">
      {icon('wallet',20)}
      <div style="font-size:16.5px;font-weight:800;color:#0A1B33;line-height:1.3">Included with every<br>rollout</div>
    </div>
    <div style="width:1px;height:40px;background:#E5EAF2"></div>
    <div class="bullet" style="flex:1"><div class="ichip sm">{icon('book-open',16)}</div><p style="font-size:14px;color:#33415C"><b>User guide</b> (HTML + PDF)</p></div>
    <div class="bullet" style="flex:1"><div class="ichip sm">{icon('play-circle',16)}</div><p style="font-size:14px;color:#33415C"><b>Walkthrough video</b></p></div>
    <div class="bullet" style="flex:1"><div class="ichip sm">{icon('presentation',16)}</div><p style="font-size:14px;color:#33415C"><b>This deck</b> as training material</p></div>
    <div class="bullet" style="flex:1"><div class="ichip sm">{icon('message-square',16)}</div><p style="font-size:14px;color:#33415C"><b>WhatsApp-first support</b> during month one</p></div>
  </div>
</div>
"""
slides.append(wrap(s37))

# ================================================================ 38. CLOSING
s38 = f"""
<img class="bg" src="{P}laptop-desk.jpg">
<div class="ov" style="background:linear-gradient(100deg,rgba(9,20,42,.92) 0%,rgba(10,24,49,.72) 52%,rgba(10,24,49,.55) 100%)"></div>
<div style="position:absolute;left:80px;top:118px;max-width:600px">
  <div style="font-size:12.5px;font-weight:800;letter-spacing:.24em;color:#7FB0E8;text-transform:uppercase">The Next Step</div>
  <div style="font-size:44px;font-weight:800;color:#fff;letter-spacing:-.02em;line-height:1.15;margin-top:16px">See your own project in it.</div>
  <div style="font-size:15px;line-height:1.65;color:#C9D8F0;margin-top:18px;max-width:540px">Bring one live project — its hazri book, diesel register and last RA bill. In a 45-minute session we load the shape of it into the demo and run your week: morning hazri, one delivery, one approval, one RA bill. You keep the export.</div>
  <div style="border-left:3px solid #38BDF8;padding-left:18px;margin-top:30px">
    <div style="font-size:15px;font-weight:800;color:#fff">DE-CPM · Domain Expansion</div>
    <div style="font-size:14px;color:#9DB2D9;margin-top:8px">ishwar@domainexpansion.in</div>
    <div style="font-size:14px;color:#9DB2D9;margin-top:5px">+91 95294 33664</div>
    <div style="font-size:14px;color:#9DB2D9;margin-top:5px">domainexpansion.in · cpm.domainexpansion.in</div>
  </div>
  <div style="margin-top:26px"><span class="pill navy">Every screen in this deck is live software.</span></div>
</div>
"""
slides.append(wrap(s38, "dark-slide"))

# ================================================================ write
html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
{''.join(slides)}
</body></html>"""

out = os.path.join(os.path.dirname(__file__), "slides.html")
open(out, "w").write(html)
print("wrote", out, "slides:", len(slides))
