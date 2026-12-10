# -*- coding: utf-8 -*-
"""Shared design library for the DE-CPM 38-slide deck rebuild.

Replicates the original light-theme design exactly:
- Manrope everywhere (400-800), light slate page #F7F9FC
- Navy ink #0A1B33, brand blue #1E40AF, sky accent #38BDF8
- Gradient underline #2563EB -> #38BDF8
- Browser frames (mac traffic lights + URL pill) and phone frames
- Amber SIGNAL / Before callouts, icon chips, pills, tables, timeline
"""

W, H = 1490, 830

# ---------------------------------------------------------------- icons
# Lucide-style 24x24 stroke icons (inner SVG content).
I = {
"book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
"fuel": '<line x1="3" y1="22" x2="15" y2="22"/><line x1="4" y1="9" x2="14" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
"truck": '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
"hourglass": '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
"alert-triangle": '<path d="M21.73 18l-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
"refresh-cw": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>',
"users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
"lock": '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
"key-round": '<path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l3.59-3.59A5.5 5.5 0 1 0 20 9L2 18z"/><circle cx="18.5" cy="5.5" r="1" fill="currentColor" stroke="none"/>',
"fingerprint": '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>',
"megaphone": '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
"activity": '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
"bar-chart-3": '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
"zap": '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
"user-cog": '<circle cx="10" cy="7" r="4"/><path d="M10.3 15H7a4 4 0 0 0-4 4v2"/><circle cx="18" cy="8" r="3"/><path d="M18 5v-2"/><path d="M18 13v-2"/><path d="M21 8h2"/><path d="M15 8h-2"/>',
"layout-grid": '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
"user-check": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
"gauge": '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
"landmark": '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
"file-text": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
"file-check": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
"calendar": '<path d="M8 2v4"/><path d="M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>',
"camera": '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
"contrast": '<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20z" fill="currentColor" stroke="none"/>',
"repeat": '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
"git-compare": '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/>',
"bell": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
"briefcase": '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
"table": '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="12" y1="3" x2="12" y2="21"/>',
"trending-up": '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
"piggy": '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3.2 2 4.5V20h4v-2h4v2h4v-4c1-.5 1.7-1 2-2h2v-4c0-1.5-1-2-2-2z"/><circle cx="16" cy="10" r=".5" fill="currentColor"/>',
"calculator": '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><line x1="16" y1="10" x2="16.01" y2="10"/><line x1="12" y1="10" x2="12.01" y2="10"/><line x1="8" y1="10" x2="8.01" y2="10"/><line x1="12" y1="14" x2="12.01" y2="14"/><line x1="8" y1="14" x2="8.01" y2="14"/><line x1="12" y1="18" x2="12.01" y2="18"/><line x1="8" y1="18" x2="8.01" y2="18"/>',
"laptop": '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
"play-circle": '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16"/>',
"presentation": '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
"message-square": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
"eye": '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
"eye-off": '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
"x-circle": '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
"check-circle": '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
"shield-user": '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><circle cx="12" cy="9" r="2"/><path d="M12 12v3"/>',
"shield-check": '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
"shield": '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
"store": '<path d="M3 9V7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1-3 3 3 3 0 0 1-3-3z"/><path d="M5 12v9h14v-9"/><path d="M9 21v-6h6v6"/>',
"wrench": '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
"history": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
"crosshair": '<circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/><line x1="12" y1="6" x2="12" y2="2"/><line x1="12" y1="22" x2="12" y2="18"/>',
"cloud": '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
"info": '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
"lightbulb": '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/>',
"arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
"layers": '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
"award": '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
"user-plus": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>',
"ban": '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
"building": '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
"folder": '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
"sliders": '<line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>',
"archive": '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
"clipboard-check": '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
"clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
"languages": '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
"pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
"locate": '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>',
"map-pin": '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>',
"wallet": '<path d="M20 12V8H6a2 2 0 0 1-2-2 2 2 0 0 1 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
"badge-check": '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
}

def icon(name, size=18, color="#1E40AF", sw=2):
    return ('<svg class="ic" width="%d" height="%d" viewBox="0 0 24 24" fill="none" stroke="%s" '
            'stroke-width="%s" stroke-linecap="round" stroke-linejoin="round" style="display:block">%s</svg>'
            % (size, size, color, sw, I[name]))


# ---------------------------------------------------------------- CSS
CSS = """
@font-face { font-family:'Manrope'; src:url('../assets/fonts/manrope-400.woff2') format('woff2'); font-weight:400; }
@font-face { font-family:'Manrope'; src:url('../assets/fonts/manrope-500.woff2') format('woff2'); font-weight:500; }
@font-face { font-family:'Manrope'; src:url('../assets/fonts/manrope-600.woff2') format('woff2'); font-weight:600; }
@font-face { font-family:'Manrope'; src:url('../assets/fonts/manrope-700.woff2') format('woff2'); font-weight:700; }
@font-face { font-family:'Manrope'; src:url('../assets/fonts/manrope-800.woff2') format('woff2'); font-weight:800; }
* { margin:0; padding:0; box-sizing:border-box; }
html,body { background:#E7EBF2; font-family:'Manrope',system-ui,sans-serif; -webkit-font-smoothing:antialiased; }
.slide { position:relative; width:@SLIDE_Wpx; height:@SLIDE_Hpx; background:#F7F9FC; overflow:hidden; margin:0 auto 26px auto; }
.slide.dark-slide { color:#fff; }

/* text atoms */
.eyebrow { font-size:12.5px; font-weight:800; letter-spacing:.24em; color:#1E40AF; text-transform:uppercase; }
.h1 { font-size:42px; line-height:1.14; font-weight:800; letter-spacing:-.02em; color:#0A1B33; }
.h1 .blue { color:#1E40AF; }
.rule { width:64px; height:6px; border-radius:3px; background:linear-gradient(90deg,#2563EB,#38BDF8); margin-top:14px; }
.body { font-size:15.5px; line-height:1.6; color:#5A6B85; }
.note { font-size:12.5px; color:#64748B; }
b, strong { font-weight:700; color:#0A1B33; }
.blueb { color:#1E40AF; font-weight:700; }
.orb { color:#B45309; font-weight:700; }

/* cards */
.card { background:#fff; border:1px solid #E5EAF2; border-radius:16px; box-shadow:0 1px 2px rgba(15,23,42,.05); }
.ichip { width:40px; height:40px; border-radius:11px; background:#E3EDFF; display:flex; align-items:center; justify-content:center; flex:none; }
.ichip.sm { width:34px; height:34px; border-radius:9px; }

/* chips / pills */
.pill { display:inline-flex; align-items:center; gap:7px; padding:7px 14px; border-radius:999px; white-space:nowrap;
        background:#EFF4FF; border:1px solid #DBE7FE; color:#1E40AF; font-size:12.5px; font-weight:700; }
.pill.amber { background:#FDF6EC; border-color:#F6E3C6; color:#B45309; }
.pill.navy { background:rgba(255,255,255,.09); border-color:rgba(255,255,255,.22); color:#DCE7FA; }
.pill.mint { background:#EAF7F1; border-color:#CBEADD; color:#0E7A46; }

/* amber callouts */
.callout { display:flex; gap:12px; align-items:flex-start; background:#FBEEDC; border:1px solid #F2DCBB;
           border-radius:12px; padding:15px 18px; }
.callout .tag { font-size:11px; font-weight:800; letter-spacing:.18em; color:#B45309; text-transform:uppercase; margin-bottom:4px; }
.callout .txt { font-size:14.5px; line-height:1.5; color:#8A5A17; }
.callout .txt b { color:#B45309; }
.callout .txt, .callout .txt strong { color:#7C2D12; }
.callout.flat .txt { color:#8A5A17; }

/* navy callout */
.callout-navy { display:flex; gap:14px; align-items:center; background:#0E2148; border-radius:14px; padding:20px 24px; }
.callout-navy .txt { font-size:15.5px; line-height:1.5; color:#EAF1FF; }
.callout-navy .txt b { color:#fff; }

/* browser frame */
.browser { background:#fff; border:1px solid #E2E8F0; border-radius:12px; overflow:hidden;
           box-shadow:0 10px 26px -14px rgba(15,23,42,.22), 0 2px 6px rgba(15,23,42,.05); }
.browser .bar { height:30px; display:flex; align-items:center; padding:0 12px; gap:8px;
                background:#fff; border-bottom:1px solid #EDF1F7; }
.browser .dots { display:flex; gap:6px; }
.browser .dot { width:9px; height:9px; border-radius:50%; }
.browser .url { flex:1; height:19px; border-radius:999px; background:#F6F8FB; border:1px solid #E5EAF2;
                font-size:10.5px; color:#64748B; display:flex; align-items:center; padding:0 12px;
                white-space:nowrap; overflow:hidden; letter-spacing:.01em; }
.browser .view { background:#0B1220; }
.browser .view img { display:block; width:100%; height:100%; object-fit:fill; }
.cap { font-size:13px; color:#64748B; line-height:1.45; }

/* phone frame */
.phone { background:#0A1B33; border-radius:30px; padding:9px; box-shadow:0 14px 30px -16px rgba(15,23,42,.35); }
.phone .screen { border-radius:22px; overflow:hidden; background:#12161C; }
.phone .screen img { display:block; width:100%; height:100%; object-fit:fill; }

/* icon bullets */
.bullet { display:flex; gap:12px; align-items:flex-start; }
.bullet .ichip { margin-top:1px; }
.bullet p { font-size:15px; line-height:1.55; color:#5A6B85; }
.bullet p b { color:#0A1B33; font-weight:700; }

/* quote bullets (left border) */
.qline { border-left:3px solid #C7D8F5; padding-left:14px; font-size:15px; line-height:1.5; color:#5A6B85; }
.qline b { color:#0A1B33; }

/* stat box */
.stat { background:#fff; border:1px solid #E5EAF2; border-radius:12px; box-shadow:0 1px 2px rgba(15,23,42,.05);
        padding:14px 18px 12px 18px; }
.stat .n { font-size:27px; font-weight:800; color:#1E40AF; letter-spacing:-.01em; line-height:1.1; }
.stat .l { font-size:10.5px; font-weight:700; letter-spacing:.14em; color:#64748B; text-transform:uppercase; margin-top:5px; }

/* numbered card */
.ncard { background:#fff; border:1px solid #E5EAF2; border-radius:14px; box-shadow:0 1px 2px rgba(15,23,42,.05); padding:20px 22px; }
.ncard .num { display:flex; align-items:center; gap:14px; }
.ncard .num .n { font-size:30px; font-weight:800; color:#1E40AF; letter-spacing:-.01em; }
.ncard .num .ln { flex:1; height:1px; background:#E5EAF2; }
.ncard .t { font-size:16.5px; font-weight:800; color:#0A1B33; margin-top:10px; }
.ncard .d { font-size:13.5px; line-height:1.5; color:#5A6B85; margin-top:6px; }

/* footer strip icon note */
.fnote { display:flex; align-items:center; gap:9px; font-size:13px; color:#64748B; }

/* photo overlays for divider slides */
.ov { position:absolute; inset:0; }
img.bg { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
""".replace('@SLIDE_W', str(W)).replace('@SLIDE_H', str(H))


# ---------------------------------------------------------------- components
def bullet(ic, html, chip=40):
    return ('<div class="bullet"><div class="ichip%s">%s</div><p>%s</p></div>'
            % (' sm' if chip == 34 else '', icon(ic, 19 if chip == 40 else 17), html))

def qbullet(html):
    return '<div class="qline">%s</div>' % html

def browser(url, img, w, h_view, alt_bg="#0B1220"):
    """Browser frame with mac chrome. h_view chosen so img (1440x900) fits exactly."""
    return ('<div class="browser" style="width:%dpx">'
            '<div class="bar"><div class="dots">'
            '<div class="dot" style="background:#EE6A5F"></div>'
            '<div class="dot" style="background:#F5BD4F"></div>'
            '<div class="dot" style="background:#61C454"></div>'
            '</div><div class="url">%s</div></div>'
            '<div class="view" style="height:%dpx;background:%s"><img src="%s"></div>'
            '</div>' % (w, url, h_view, alt_bg, img))

def phone(img, w_screen):
    h_screen = round(w_screen * 844 / 390)
    return ('<div class="phone" style="width:%dpx"><div class="screen" style="height:%dpx"><img src="%s"></div></div>'
            % (w_screen + 18, h_screen, img))

def callout_signal(html, ic="megaphone"):
    return ('<div class="callout"><div style="margin-top:1px">%s</div>'
            '<div><div class="tag">Signal</div><div class="txt">%s</div></div></div>'
            % (icon(ic, 20, "#B45309"), html))

def callout_plain(html, ic):
    return ('<div class="callout"><div style="margin-top:1px">%s</div>'
            '<div class="txt" style="margin-top:2px">%s</div></div>' % (icon(ic, 20, "#B45309"), html))

def callout_navy(html, ic="lightbulb"):
    return ('<div class="callout-navy"><div>%s</div><div class="txt">%s</div></div>'
            % (icon(ic, 22, "#8EC2F2"), html))

def eyebrow(t): return '<div class="eyebrow">%s</div>' % t
def h1(t, rule=True, size=42, color="#0A1B33"):
    r = '<div class="rule"></div>' if rule else ''
    return ('<div class="h1" style="font-size:%dpx;color:%s">%s</div>%s' % (size, color, t, r))
