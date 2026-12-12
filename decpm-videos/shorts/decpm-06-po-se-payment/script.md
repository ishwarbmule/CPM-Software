# PO से Payment तक — decpm-06-po-se-payment

**Hook:** Vendor bills ka dher
**Composition:** `Decpm6Chain` · 1080x1920 @30fps · 120s · Hindi VO (hi-IN-MadhurNeural)

## Beat sheet

| time | beat | VO |
|---|---|---|
|   0.0–  9.7 | hook     | Vendor के दस bill, तीन GRN, छह PO — और कोई नहीं जानता कौन किस से मैच करता है. |
|  10.0– 18.1 | chain    | DE-CPM में पूरी chain एक line में है — Vendor Master से Payment तक. |
|  18.5– 26.6 | chain    | Vendor Master में हर vendor का पूरा record — GST, TDS, bank details, काम का दायरा. |
|  27.0– 35.1 | chain    | Rate Contract lock करो — material का rate तय. PO उसी rate पर बनेगा, negotiation की गुंजाइश शून्य. |
|  35.5– 43.6 | chain    | PO issue → GRN gate पर → vendor का bill. तीनों दस्तावेज़ एक ही जगह, एक ही लिंक में. |
|  44.0– 55.6 | match    | Three-way match खुद चलता है — PO, weighbridge, GRN. फर्क हुआ तो invoice वहीं hold. |
|  56.0– 67.7 | match    | Matched invoice Approvals में जाती है — approve होते ही Payment Management में prepared. |
|  68.0– 77.0 | pay      | Payment तीन stage से गुजरता है — prepared, approved, paid. हर stage का नाम और समय दर्ज. |
|  77.3– 86.3 | pay      | TDS line-level कटता है, ledger में खुद post होता है. Aging report बताती है — कौन सा payment कब pending. |
|  86.7– 95.7 | pay      | Vendor का portal भी है — अपने PO, अपने bill की status, अपना payment. 'कब मिलेगा' के फोन बंद. |
|  96.0–107.7 | close    | PO से payment तक — एक line, एक हिसाब, एक system. |
| 108.0–119.7 | close    | अगली बार — RA bill और GST की टेंशन. Follow करो. |

## Facts used (all from the real product)
- 47 working sections · 9 role apps · 2 firm modes (GST/Non-GST) · 3 languages (EN/HI/MR)
- Projects: Skyline Tower ₹182 Cr · NH-48 ₹96 Cr · Metro U-4 ₹58 Cr · Ganesh Plaza Mall · Shivaji Nagar School
- Pain points: hazri ghost attendance · JCB-04 fuel deviation · gate short weights · month-end ₹2 Cr+ shock
