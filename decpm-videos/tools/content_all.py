#!/usr/bin/env python3
"""
content_all.py — DE-CPM 10-reel content source of truth.
Each video: id, title, hook, segments (name,start,end), vo lines (beat label + Hindi text),
and a Hinglish LinkedIn post caption. Facts are strictly from the real DE-CPM product:
47 working sections, 9 role apps, 2 firm modes (GST/Non-GST), 3 languages (EN/HI/MR),
projects Skyline Tower ₹182 Cr / NH-48 ₹96 Cr / Metro U-4 ₹58 Cr / Ganesh Plaza Mall /
Shivaji Nagar School, pain points hazri ghost attendance, JCB-04 fuel deviation,
gate weighbridge short weights, month-end ₹2 Cr+ reconciliation shock.
"""
VIDEOS = [
    {
        "id": "decpm-01-paise-ki-4-kitaabein",
        "title": "पैसे की 4 किताबें",
        "comp": "Decpm1Books",
        "hook": "4 paper books eating money",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 8.0},
            {"name": "stakes", "start": 8.0, "end": 36.0},
            {"name": "system", "start": 36.0, "end": 62.0},
            {"name": "proof", "start": 62.0, "end": 96.0},
            {"name": "close", "start": 96.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "हर site पर चार किताबें चलती हैं — और चारों पैसा खाती हैं."),
            ("stakes", "पहली — hazri register. Site पर इक्कीस आदमी, register में अट्ठाईस. सात ghost मजदूर, हर महीने तनख्वाह खा रहे हैं."),
            ("stakes", "दूसरी — diesel khata. JCB-04 ने चार घंटे चला, bill बोलता है बाईस लीटर. बारह लीटर कहाँ गए?"),
            ("stakes", "तीसरी — gate register. Slip बोलती है अट्ठाईस टन, weighbridge बोलता है अठत्तर. दिन का shortage, महीने का लाखों."),
            ("problem", "और चौथी — month-end की बही. Accountant के सामने दो करोड़ से ज़्यादा का बकिया, पक्का हिसाब किसी को नहीं."),
            ("system", "अब imagine करो — एक system जहाँ site, ledger और file, तीनों एक जगह."),
            ("system", "DE-CPM में hazri सीधे app से आती है — photo के साथ, approval के साथ. Ghost नाम सीधे रिजेक्ट."),
            ("system", "Machinery logbook घंटे और diesel दोनों दर्ज करती है — deviation हुआ तो flag खुद उठता है."),
            ("system", "Gate पर gross, tare, net अपने आप — दिन के अंत में shortage report ready."),
            ("proof", "पूरे forty-seven sections. Nine role apps. GST और Non-GST — दोनों modes. तीन languages — English, Hindi, Marathi."),
            ("proof", "Skyline Tower एक सौ बयासी करोड़, NH-48 छियानवे करोड़, Metro U-4 अट्ठावन करोड़ — सब एक dashboard पर."),
            ("proof", "Entry एक बार — site पर. Ledger खुद बनता है, MIS खुद बनता है, audit log खुद बनता है."),
            ("close", "इसीलिए builders कहते हैं — DE-CPM एक system है, site के लिए, ledger के लिए, और file के लिए."),
            ("close", "अगली video में — entry एक बार, काम चार जगह. Follow करके रखो."),
        ],
        "post": (
            "हर site पर 4 किताबें चलती हैं — hazri register, diesel khata, gate register, और month-end की बही.\n\n"
            "चारों का एक ही काम — पैसा खाना. Ghost मजदूर, डीज़ल का फर्क, weighbridge पर कटना, और month-end का ₹2 Cr+ का अनरिकॉन्साइल्ड बकिया.\n\n"
            "DE-CPM — एक system, site के लिए, ledger के लिए, file के लिए.\n"
            "47 working sections · 9 role apps · GST + Non-GST · English/Hindi/Marathi.\n\n"
            "#ConstructionManagement #DECPM #Builders #RealEstate #ConstructionIndia #ProjectManagement #SiteToLedger"
        ),
    },
    {
        "id": "decpm-02-entry-ek-baar",
        "title": "Entry सिर्फ एक बार",
        "comp": "Decpm2Once",
        "hook": "Same entry typed 4 times",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 8.0},
            {"name": "stakes", "start": 8.0, "end": 20.0},
            {"name": "system", "start": 20.0, "end": 48.0},
            {"name": "flow", "start": 48.0, "end": 74.0},
            {"name": "proof", "start": 74.0, "end": 98.0},
            {"name": "close", "start": 98.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "एक ही entry, चार बार — paper पर, Excel में, WhatsApp में, ledger में. चारों जगह अलग-अलग गलती."),
            ("stakes", "Subah site engineer register भरता है, शाम को clerk ledger में लिखता है, रात को accountant Excel में डालता है."),
            ("system", "DE-CPM में यह chain टूटती है — entry सिर्फ एक बार, सीधे site से."),
            ("system", "Daily Workbook में दिन का काम plan होता है — task broadcast होता है मिस्त्री के phone पर."),
            ("system", "काम पूरा? Photo mandatory — बिना completion photo, task complete नहीं माना जाएगा."),
            ("flow", "और अब asli jadoo — हर entry अपने आप ledger में पहुँचती है."),
            ("flow", "Hazri से labor cost. Machinery के घंटों से fuel cost. GRN से stock. Petty cash से site expense."),
            ("flow", "Daybook खुद बनता है. Project का P&L खुद update होता है — ex-GST, cost heads के साथ."),
            ("proof", "मतलब — site पर जो हुआ, वही ledger में. Ledger में जो है, वही MIS में. तीसरी entry, कोई mismatch, कुछ नहीं."),
            ("proof", "Approvals queue में supervisor हर entry cross-check करता है — बिना approval, ledger में कुछ नहीं घुसता."),
            ("close", "एक बार entry — site, ledger और file, तीनों जगह. यही DE-CPM का वादा है."),
            ("close", "अगली बार — ghost मजदूर का खेल कैसे खत्म होता है. Follow करो."),
        ],
        "post": (
            "एक ही data, 4 बार type — paper पर, Excel में, WhatsApp में, ledger में.\n\n"
            "गलती एक बार होती है, दोष चार जगह दिखता है. DE-CPM में entry सिर्फ एक बार — site पर.\n\n"
            "Daily Workbook → Task Broadcast (photo mandatory) → हर entry खुद ledger में → Daybook खुद → P&L खुद.\n\n"
            "One system for the site, the ledger and the file.\n\n"
            "#DECPM #ConstructionManagement #SiteEngineer #Builders #DigitalConstruction #OneEntry"
        ),
    },
    {
        "id": "decpm-03-ghost-mazdoor",
        "title": "Ghost मजदूर का खेल",
        "comp": "Decpm3Ghost",
        "hook": "38 names on hazri, 29 men on site",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 9.0},
            {"name": "stakes", "start": 9.0, "end": 22.0},
            {"name": "system", "start": 22.0, "end": 52.0},
            {"name": "proof", "start": 52.0, "end": 84.0},
            {"name": "payroll", "start": 84.0, "end": 100.0},
            {"name": "close", "start": 100.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "Hazri register में अट्ठाईस नाम. Site पर गिना तो उन्नीस आदमी. नौ लोग कहाँ हैं? हैं ही नहीं."),
            ("stakes", "हर ghost नाम मतलब हर दिन की पगार — बिना काम, बिना आदमी. महीने के हिसाब में लाखों का leak."),
            ("system", "पक्का सिस्टम चाहिए — भरोसे पर नहीं, data पर चलने वाला."),
            ("system", "DE-CPM का Labor और Mistri Hazri module — हर project का अलग record, हर मिस्त्री की अपनी gang."),
            ("system", "सुबह मिस्त्री app पर gang का count डालता है, site engineer अपनी आँख से confirm करता है."),
            ("system", "Approvals queue में हर hazri का cross-check — कल के count से आज का count, shift से shift."),
            ("proof", "अजीब count? Flag उठता है. Supervisor पूछताछ करता है — तभी approve, तभी post."),
            ("proof", "Approve होते ही खुद-ब-खुद payroll-ready data — gang-wise, project-wise, दिन-wise."),
            ("payroll", "वही hazri सीधे ledger में labor cost बन जाती है — दोबारा लिखने की ज़रूरत ही नहीं."),
            ("payroll", "Month-end पर Payroll में बस एक button — पूरा पगार हिसाब, advance काटकर, बकिया के साथ."),
            ("close", "Ghost मजदूर का खेल खत्म — क्योंकि हर रुपया अब एक असली आदमी के नाम पर जाता है."),
            ("close", "अगली बार — JCB-04 के diesel का राज़. Follow करना मत भूलना."),
        ],
        "post": (
            "Hazri register में 28 नाम. Site पर गिना तो 19.\n\n"
            "9 ghost मजदूर — हर दिन की पगार, महीने में लाखों का leak. भरोसे पर चलने वाली हर site यही खाती है.\n\n"
            "DE-CPM का Labor & Mistri Hazri: gang-wise attendance → site engineer confirm → Approvals Queue cross-check → खुद payroll-ready data → सीधे ledger.\n\n"
            "हर रुपया एक असली आदमी के नाम पर.\n\n"
            "#DECPM #LaborManagement #GhostLabor #ConstructionPayroll #Builders #ConstructionIndia"
        ),
    },
    {
        "id": "decpm-04-jcb-diesel-raaz",
        "title": "JCB-04 का diesel राज़",
        "comp": "Decpm4Diesel",
        "hook": "JCB-04: 22L diesel, 4 hrs work",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 10.0},
            {"name": "stakes", "start": 10.0, "end": 22.0},
            {"name": "system", "start": 22.0, "end": 50.0},
            {"name": "flag", "start": 50.0, "end": 74.0},
            {"name": "proof", "start": 74.0, "end": 98.0},
            {"name": "close", "start": 98.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "JCB-04 ने आज सिर्फ चार घंटे काम किया. लेकिन diesel bill बोल रहा है — बाईस लीटर."),
            ("stakes", "लीटर के हिसाब से सोलह हज़ार से ज़्यादा. सवाल एक ही है — बारह लीटर कहाँ गया?"),
            ("system", "Site पर सब कहते हैं — machine ज़्यादा खाती है. Excel में सबूत किसी के पास नहीं."),
            ("system", "DE-CPM की Machinery Logbook में हर machine का पूरा record — hours भी, diesel भी, operator का नाम भी."),
            ("system", "Operator shift के hours डालता है. Fuel-in site engineer करता है — लीटर और rate के साथ."),
            ("flag", "और system खुद हिसाब लगाता है — इतने घंटे में इतना diesel सही है या नहीं. नहीं? Deviation flag."),
            ("flag", "JCB-04 पर flag उठ चुका है — तीन दिन लगातार, hours से ज़्यादा fuel. Owner के dashboard पर लाल alert."),
            ("proof", "Month के अंत में report ready — machine-wise, operator-wise, hours-versus-liters."),
            ("proof", "सबूत अब Excel में नहीं — system में है, तारीख के साथ, नाम के साथ."),
            ("close", "जब हर लीटर का हिसाब होता है, तो diesel की चोरी अपने आप बंद. डर machine का नहीं — data का होना चाहिए."),
            ("close", "अगली बार — gate पर कटती है तो कैसे पकड़ें. Follow करो."),
        ],
        "post": (
            "JCB-04: 4 घंटे काम. Diesel bill: 22 लीटर.\n\n"
            "बारह लीटर कहाँ गए? Site पर हर कोई जानता है, पर Excel में सबूत नहीं होता.\n\n"
            "DE-CPM Machinery Logbook: operator hours → engineer fuel-in → खुद deviation flag (JCB-04 flagged) → owner dashboard पर red alert → month-end hours-vs-liters report.\n\n"
            "डर machine का नहीं — data का होना चाहिए.\n\n"
            "#DECPM #MachineryLogbook #DieselTheft #ConstructionEquipment #FuelMonitoring #Builders"
        ),
    },
    {
        "id": "decpm-05-gate-par-kata",
        "title": "Gate पर कटता है",
        "comp": "Decpm5Gate",
        "hook": "Slip says 28T, gate says 26.8T",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 9.0},
            {"name": "stakes", "start": 9.0, "end": 20.0},
            {"name": "system", "start": 20.0, "end": 50.0},
            {"name": "grn", "start": 50.0, "end": 78.0},
            {"name": "proof", "start": 78.0, "end": 100.0},
            {"name": "close", "start": 100.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "Truck gate पर आया. Slip बोली अट्ठाईस टन. Weighbridge बोला अठत्तर. दस प्रतिशत कहाँ गया?"),
            ("stakes", "Roz का shortage, महीने में टनों का नुकसान — और किताब में कहीं लिखा ही नहीं."),
            ("system", "DE-CPM का Gate और Weighbridge module हर entry पकड़ में लेता है."),
            ("system", "Gate पर gross weight, tare weight, net weight — तीनों अपने आप दर्ज."),
            ("system", "Supplier की slip के साथ खुद compare — slip अट्ठाईस, gate अठत्तर? Day-end shortage report में लाल."),
            ("grn", "Material Receipt में GRN बनता है — कितना आया, कितना quality pass हुआ, कितना site पर issue हुआ."),
            ("grn", "Stock register खुद update होता है — project-wise, material-wise. Ledger में material cost भी खुद."),
            ("proof", "Month-end पर owner के पास एक ही जवाब — कौन सा supplier, कितनी बार, कितना फर्क. नाम के साथ."),
            ("proof", "अगली delivery से पहले ही supplier को पता चल जाता है — इस site पर हिसाब होता है."),
            ("close", "Gate की चोरी बंद — क्योंकि हर टन अब नाम के साथ दर्ज है."),
            ("close", "अगली बार — PO से payment तक की पूरी chain. Follow करो."),
        ],
        "post": (
            "Slip: 28 टन. Weighbridge: 26.8 टन.\n\n"
            "1.2 टन — आज. रोज़. हर truck पर. महीने में टनों का नुकसान, किताब में कहीं नहीं लिखा.\n\n"
            "DE-CPM Gate & Weighbridge: gross/tare/net खुद → slip-vs-gate compare → day-end shortage report → GRN → stock + ledger खुद.\n\n"
            "हर टन नाम के साथ दर्ज.\n\n"
            "#DECPM #Weighbridge #MaterialManagement #GateRegister #ConstructionMaterials #Builders"
        ),
    },
    {
        "id": "decpm-06-po-se-payment",
        "title": "PO से Payment तक",
        "comp": "Decpm6Chain",
        "hook": "Vendor bills ka dher",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 10.0},
            {"name": "chain", "start": 10.0, "end": 44.0},
            {"name": "match", "start": 44.0, "end": 68.0},
            {"name": "pay", "start": 68.0, "end": 96.0},
            {"name": "close", "start": 96.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "Vendor के दस bill, तीन GRN, छह PO — और कोई नहीं जानता कौन किस से मैच करता है."),
            ("chain", "DE-CPM में पूरी chain एक line में है — Vendor Master से Payment तक."),
            ("chain", "Vendor Master में हर vendor का पूरा record — GST, TDS, bank details, काम का दायरा."),
            ("chain", "Rate Contract lock करो — material का rate तय. PO उसी rate पर बनेगा, negotiation की गुंजाइश शून्य."),
            ("chain", "PO issue → GRN gate पर → vendor का bill. तीनों दस्तावेज़ एक ही जगह, एक ही लिंक में."),
            ("match", "Three-way match खुद चलता है — PO, weighbridge, GRN. फर्क हुआ तो invoice वहीं hold."),
            ("match", "Matched invoice Approvals में जाती है — approve होते ही Payment Management में prepared."),
            ("pay", "Payment तीन stage से गुजरता है — prepared, approved, paid. हर stage का नाम और समय दर्ज."),
            ("pay", "TDS line-level कटता है, ledger में खुद post होता है. Aging report बताती है — कौन सा payment कब pending."),
            ("pay", "Vendor का portal भी है — अपने PO, अपने bill की status, अपना payment. 'कब मिलेगा' के फोन बंद."),
            ("close", "PO से payment तक — एक line, एक हिसाब, एक system."),
            ("close", "अगली बार — RA bill और GST की टेंशन. Follow करो."),
        ],
        "post": (
            "10 vendor bills. 3 GRN. 6 PO. कौन किस से मैच करता है?\n\n"
            "Double payment audit में पकड़ में आती है — audit से पहले system में रोकी जाती है.\n\n"
            "DE-CPM procurement chain: Vendor Master → Rate Contract → PO → GRN → 3-way match (PO/weighbridge/GRN) → invoice matching → Payment (prepared/approved/paid) → line-level TDS → aging.\n\n"
            "Vendor का अपना portal — PO, bill status, payment. 'कब मिलेगा' वाले फोन बंद.\n\n"
            "#DECPM #Procurement #ThreeWayMatch #ConstructionProcurement #POtoPayment #Builders"
        ),
    },
    {
        "id": "decpm-07-ra-bill-gst",
        "title": "RA Bill और GST",
        "comp": "Decpm7RA",
        "hook": "25 tarikh panic",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 9.0},
            {"name": "stakes", "start": 9.0, "end": 20.0},
            {"name": "rabill", "start": 20.0, "end": 48.0},
            {"name": "gst", "start": 48.0, "end": 80.0},
            {"name": "proof", "start": 80.0, "end": 100.0},
            {"name": "close", "start": 100.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "बाईस-पच्चीस तारीख — client को RA bill भेजना है, GST return भी भरना है, TDS certificate भी बनाना है."),
            ("stakes", "Excel, Tally, WhatsApp — तीन जगह का हिसाब, तीन तरह की गलती का chance."),
            ("rabill", "DE-CPM में RA Bill सीधे work-done से बनता है — कितना काम हुआ, उतना bill."),
            ("rabill", "Retention warranty के साथ, EMD के साथ — माइनस होने वाली हर चीज़ खुद calculate."),
            ("rabill", "Invoice जाती है client को — और Receivables Aging में बैठ जाती है. कौन सा payment कितने दिन लटका है, सब दिखता है."),
            ("rabill", "Government project? File Tracker में हर file की status — कहाँ अटकी, कब आगे बढ़ी."),
            ("gst", "GST side पर — GSTR-1, GSTR-3B, GSTR-9, तैयार data के साथ."),
            ("gst", "ITC register खुद भरता है — GRN से, invoice से. Tax calendar याद रखता है — तुम्हें भूलने नहीं देता."),
            ("proof", "Accountant का month-end अब panic नहीं — checklist. बिल निकला, return भरा, aging देखी."),
            ("proof", "एक ही system में, एक ही सुबह में."),
            ("close", "RA bill से GST return तक — बिना घबराहट, बिना mismatch."),
            ("close", "अगली बार — boss का one-pager, दो मिनट में. Follow करो."),
        ],
        "post": (
            "25 तारीख: RA bill भेजो, GST return भरो, TDS certificate बनाओ. तीनों एक ही दिन?\n\n"
            "Excel + Tally + WhatsApp की त्रिपटल कवायद को DE-CPM एक system में बदल देता है.\n\n"
            "RA Bills (retention + EMD खुद) → Receivables Aging → File Tracker (govt files) → GST Filing (GSTR-1/3B/9) → ITC register → Tax Calendar.\n\n"
            "Month-end अब panic नहीं — checklist.\n\n"
            "#DECPM #RABills #GST #ConstructionFinance #GSTR3B #ITC #ConstructionAccounting"
        ),
    },
    {
        "id": "decpm-08-boss-ka-one-pager",
        "title": "Boss का one-pager",
        "comp": "Decpm8MIS",
        "hook": "Boss: P&L dikhao",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 9.0},
            {"name": "stakes", "start": 9.0, "end": 20.0},
            {"name": "pnl", "start": 20.0, "end": 52.0},
            {"name": "mis", "start": 52.0, "end": 80.0},
            {"name": "proof", "start": 80.0, "end": 100.0},
            {"name": "close", "start": 100.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "महीने का पहला दिन. Boss का एक message — 'project का P&L आज चाहिए.'"),
            ("stakes", "Accountant की दिन भर की तैयारी — चार Excel, दो बही. और शाम को भी फर्क रह जाता है."),
            ("pnl", "DE-CPM में वही P&L live है — boss के phone पर, इसी वक्त."),
            ("pnl", "Project-wise P&L, ex-GST — छह cost heads में बँटा: labor, material, machinery, subcontract, site expense, overhead."),
            ("pnl", "आज की hazri कल के P&L में. कल का GRN आज के P&L में. Numbers जिंदा हैं — कागज़ वाले नहीं."),
            ("pnl", "WIP, advance, EMD, retention — ऊपर से नीचे तक पूरा financial picture."),
            ("mis", "और Executive MIS — एक click में Excel, PDF, PPT. Board meeting से पहले बस एक button."),
            ("mis", "Operational reports — hazri, machinery, material. Financial — P&L, aging, cash. Analyst console — गहराई में जाने के लिए."),
            ("proof", "Boss को चाहिए एक पन्ना. DE-CPM देता है पूरा नियंत्रण — और one-pager खुद बना देता है."),
            ("proof", "क्योंकि असली control वहाँ है जहाँ number जिंदा होते हैं."),
            ("close", "Live P&L, live MIS, live निर्णय — यही DE-CPM का फर्क है."),
            ("close", "अगली बार — नौ apps, एक control room. Follow करना मत भूलो."),
        ],
        "post": (
            "Boss: 'Project का P&L आज चाहिए.'\n\n"
            "Accountant: 4 Excel + 2 बही + पूरा दिन. शाम को भी फर्क रह जाता है.\n\n"
            "DE-CPM: Project P&L live — ex-GST, 6 cost heads, WIP/advance/EMD/retention समेत. Executive MIS से Excel/PDF/PPT एक click में.\n\n"
            "Numbers जिंदा हैं — कागज़ वाले नहीं.\n\n"
            "#DECPM #ConstructionFinance #ProjectPL #ExecutiveMIS #BoardReporting #Builders #Developers"
        ),
    },
    {
        "id": "decpm-09-9-apps-ek-control",
        "title": "9 apps, एक control room",
        "comp": "Decpm9Roles",
        "hook": "Owner ka phone = control room",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 8.0},
            {"name": "apps", "start": 8.0, "end": 38.0},
            {"name": "admin", "start": 38.0, "end": 70.0},
            {"name": "security", "start": 70.0, "end": 96.0},
            {"name": "close", "start": 96.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "Owner को लगता है सब control में है. जब तक नौ apps का नक्शा नहीं देखते — तब तक."),
            ("apps", "DE-CPM में हर इंसान का अपना app, अपना दायरा — इससे ज़्यादा देखने की इजाज़त नहीं."),
            ("apps", "Site engineer का field app — hazri, material, daily workbook. Operator का app — machine logbook."),
            ("apps", "Vendor का portal — सिर्फ अपने PO, अपने bill, अपना payment. दूसरे project की खिड़की तक नहीं खुलती."),
            ("apps", "Manager का app — पूरा project, पूरा P&L, पूरा control. और सबके ऊपर — Admin Panel."),
            ("admin", "Team Accounts में एक नियम टस-से-मस — एक account, एक role, एक project domain."),
            ("admin", "Vendor access दो बटन में — grant और revoke. कल का ठेकेदार आज दूर हुआ, तो उसका access भी दूर."),
            ("security", "Security की कवायद देखो — passwords hashed, plain text कहीं नहीं. Sessions HMAC-signed, बारह घंटे में खत्म."),
            ("security", "पाँच गलत पासवर्ड? पंद्रह मिनट lock. हर बदलाव immutable audit trail में — कौन, क्या, कब — सब दर्ज."),
            ("security", "और हर काम Approvals Queue से गुजरता है — बिना approval, कुछ भी final नहीं."),
            ("close", "नौ apps, एक control room — जिसकी चाबी owner के पास है."),
            ("close", "अगली बार — पूरा tour, दो मिनट में. Follow करके रखो."),
        ],
        "post": (
            "Owner का phone = पूरी कंपनी का control room.\n\n"
            "DE-CPM में 9 role apps — field (site engineer), operator, vendor portal, manager, analyst, auditor... हर role का अपना दायरा.\n\n"
            "Admin Panel: Team Accounts (1 account = 1 role = 1 project domain) · Vendor Access (grant/revoke, isolated) · Security (hashed passwords, HMAC 12h sessions, 5-attempt lock, immutable audit trail).\n\n"
            "बिना approval, कुछ final नहीं.\n\n"
            "#DECPM #RoleBasedAccess #ConstructionSecurity #AdminPanel #AuditTrail #ConstructionTech"
        ),
    },
    {
        "id": "decpm-10-poora-tour",
        "title": "पूरा tour — 2 मिनट",
        "comp": "Decpm10Tour",
        "hook": "Full tour in 2 minutes",
        "segments": [
            {"name": "hook", "start": 0.0, "end": 7.0},
            {"name": "hub", "start": 7.0, "end": 30.0},
            {"name": "morning", "start": 30.0, "end": 52.0},
            {"name": "noon", "start": 52.0, "end": 72.0},
            {"name": "evening", "start": 72.0, "end": 92.0},
            {"name": "stats", "start": 92.0, "end": 104.0},
            {"name": "close", "start": 104.0, "end": 120.0},
        ],
        "vo": [
            ("hook", "Construction software ढूँढ रहे हो? दो मिनट दो — पूरा घर दिखाता हूँ."),
            ("hub", "Login → Project Hub. छह project चल रहे हैं — Skyline Tower एक सौ बयासी करोड़, NH-48 छियानवे करोड़, Metro U-4 अट्ठावन करोड़, Ganesh Plaza Mall, Shivaji Nagar School."),
            ("hub", "GST firm और Non-GST firm — दोनों modes. Government और private — दोनों badges. तीन languages — English, Hindi, Marathi."),
            ("morning", "Subah — Daily Workbook, task broadcast, hazri, machinery logbook, gate register, petty cash. पूरे दिन की site, एक जगह."),
            ("noon", "दोपहर — Vendor Master, rate contract, PO, GRN, three-way match, payment. Procurement की पूरी chain एक line में."),
            ("evening", "शाम — RA bill, receivables, GST filing, bank-cash, payroll. पूरा financial दिन बंद."),
            ("evening", "और रात — Executive MIS. Excel, PDF, PPT — boss के लिए तैयार."),
            ("stats", "Forty-seven sections. Nine role apps. Two firm modes. Three languages."),
            ("stats", "Site के लिए, ledger के लिए, file के लिए — एक system. DE-CPM."),
            ("close", "LinkedIn पर DM करो — live demo book करवाओ, अपने असली project के data से देखो."),
            ("close", "DE-CPM follow करो — हर हफ्ते दो reels, construction के हर हिसाब की."),
        ],
        "post": (
            "Construction software ढूँढ रहे हो? 2 मिनट — पूरा tour.\n\n"
            "Login → Project Hub (Skyline Tower ₹182 Cr · NH-48 ₹96 Cr · Metro U-4 ₹58 Cr · Ganesh Plaza Mall · Shivaji Nagar School)\n"
            "→ Daily ops: Workbook, Hazri, Machinery, Gate, Petty Cash\n"
            "→ Procurement: Vendor → Rate Contract → PO → GRN → 3-way match → Payment\n"
            "→ Finance: RA Bills, GST (GSTR-1/3B/9), Bank & Cash, Payroll\n"
            "→ Executive MIS: Excel/PDF/PPT एक click में.\n\n"
            "47 sections · 9 role apps · 2 firm modes · 3 languages.\n\n"
            "One system for the site, the ledger and the file. Demo: LinkedIn DM.\n\n"
            "#DECPM #ConstructionSoftware #ProjectManagement #ConstructionERP #Builders #Contractors #ConstructionIndia"
        ),
    },
]
