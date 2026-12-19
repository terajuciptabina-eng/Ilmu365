export const adminHtml = String.raw`<!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#111d2d">
<link rel="icon" type="image/png" sizes="192x192" href="https://ilmu365.hellogomogie.com/app-icons/ilmu365-admin-192.png?v=20261219-ios-touch-icon-v4">
<link rel="apple-touch-icon" sizes="180x180" href="https://ilmu365.hellogomogie.com/app-icons/ilmu365-admin-180.png?v=20261219-ios-touch-icon-v4">
<link rel="manifest" href="/admin/manifest.webmanifest">
<title>Pusat Penerbitan — ILMU 365</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap" rel="stylesheet">
<style>
:root{--navy:#111d2d;--ink:#1b293a;--gold:#b99b68;--paper:#f7f6f2;--line:#e8e5de;--muted:#7c8792;--green:#527c66;--amber:#a27b3f;--red:#a34d4d;--serif:"Playfair Display",Georgia,serif;--sans:"DM Sans",Arial,sans-serif}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.65 var(--sans)}button,input,select,textarea{font:inherit}button{cursor:pointer}a{color:inherit;text-decoration:none}
.topbar{height:72px;background:var(--navy);color:white;display:flex;align-items:center;justify-content:space-between;padding:0 34px;border-bottom:1px solid #ffffff17}
.brand{display:flex;align-items:center;gap:13px}.brand-mark{width:34px;height:34px;border:1px solid #cbb68d;border-radius:50%;display:grid;place-items:center;color:#d9c49b;font:600 14px var(--serif)}.brand-name{font:600 18px var(--serif);letter-spacing:.2px}.brand-name small{display:block;font:600 10px var(--sans);letter-spacing:2px;color:#cbb68d;margin-top:2px}
.top-right{display:flex;align-items:center;gap:17px;color:#c5cdd5;font-size:13px}.secure{display:flex;align-items:center;gap:7px}.secure i{width:6px;height:6px;border-radius:50%;background:#8db59b}
.shell{max-width:1440px;margin:auto;display:grid;grid-template-columns:225px minmax(0,1fr);min-height:calc(100vh - 72px)}
.sidebar{background:#fff;border-right:1px solid var(--line);padding:28px 17px}.mobile-nav-toggle,.mobile-nav-backdrop{display:none}
.side-label{font-size:12px;letter-spacing:1.6px;color:#a28a62;font-weight:700;padding:0 12px;margin:6px 0 12px}
.side-link{width:100%;border:0;background:transparent;padding:12px;display:flex;align-items:center;gap:12px;text-align:left;color:#73808c;font-size:14px;border-radius:4px;margin:3px 0}
.side-link.active,.side-link:hover{background:#f3f0e9;color:var(--ink)}.side-icon{width:17px;text-align:center;color:#a68c5e;font-size:15px}
.side-note{margin:42px 9px 0;padding:16px 13px;background:#f6f3ec;color:#78828b;font-size:12px;line-height:1.8}.side-note b{display:block;color:var(--ink);font-size:13px;margin-bottom:4px}
.main{padding:37px clamp(22px,4vw,56px) 60px;min-width:0}
.breadcrumb{font-size:12px;color:#9aa1a8;margin-bottom:13px}.breadcrumb span{color:var(--gold);padding:0 7px}
.heading{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:27px}.eyebrow{font-size:12px;letter-spacing:1.8px;color:#a28a62;font-weight:700}
h1{font:600 34px/1.15 var(--serif);margin:8px 0 7px;letter-spacing:-.4px}.sub{color:var(--muted);font-size:13px;margin:0}
.btn{border:1px solid transparent;padding:11px 17px;display:inline-flex;align-items:center;justify-content:center;gap:9px;font-size:13px;font-weight:700;transition:background .18s}.btn-primary{background:var(--navy);color:white}.btn-primary:hover{background:#273c55}.btn-quiet{background:white;border-color:var(--line);color:var(--ink)}.btn-quiet:hover{background:#f6f3ec}.btn:disabled{opacity:.4;cursor:not-allowed}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:27px}
.stat{background:white;border:1px solid var(--line);padding:17px 18px}.stat small{display:block;font-size:12px;letter-spacing:1px;color:#8c959d}.stat strong{display:block;font:600 27px var(--serif);margin-top:5px}.stat span{font-size:12px;color:#9aa1a8}
.panel{background:white;border:1px solid var(--line)}
.toolbar{padding:17px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line)}
.tabs{display:flex;align-items:center;gap:20px;overflow:auto}.tab{border:0;background:none;padding:7px 0;color:#8b959d;font-size:12px;white-space:nowrap;border-bottom:2px solid transparent}.tab.active{color:var(--ink);border-color:var(--gold);font-weight:700}
.tools{display:flex;align-items:center;gap:8px}.search{height:42px;width:min(210px,25vw);border:1px solid var(--line);padding:0 11px;font-size:12px;outline:none}.search:focus{border-color:var(--gold)}
.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;min-width:720px}th{text-align:left;padding:12px 16px;background:#fbfaf7;color:#89929b;font-size:12px;letter-spacing:1px;font-weight:700;white-space:nowrap}td{padding:14px 16px;border-top:1px solid #efede8;font-size:13px;vertical-align:middle}tbody tr:hover{background:#fdfcf9}
.book-cell{display:flex;align-items:center;gap:12px;min-width:220px}.book-cover{display:block;flex:0 0 46px;width:46px;height:68px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:3px;padding:2px}.book-cover-placeholder{display:grid;place-items:center;flex:0 0 46px;width:46px;height:68px;padding:4px;background:#f4f1ea;border:1px dashed #d8d1c3;border-radius:3px;color:#8b806d;font-size:12px;text-align:center;line-height:1.3}.book-meta{min-width:0}.book-cell b{display:block;font:600 13px var(--serif);color:var(--ink);overflow-wrap:anywhere}.book-cell small{display:block;color:#929aa1;font-size:12px;margin-top:3px}.category{color:#77828d;font-size:12px}
.price{font-weight:700;white-space:nowrap}.status{display:inline-flex;align-items:center;gap:6px;border-radius:30px;padding:5px 9px;background:#f2f1ed;color:#68727d;font-size:12px;white-space:nowrap}.status:before{content:"";width:5px;height:5px;border-radius:50%;background:#a1a8ad}.status.review{background:#f8f1e4;color:#98713b}.status.review:before{background:#bd9553}.status.approved{background:#edf3ee;color:#50765f}.status.approved:before{background:#6c9b7b}.status.published{background:#eaf1f7;color:#496a88}.status.published:before{background:#6389ac}.status.archived{background:#f3eeee;color:#946a6a}.status.archived:before{background:#b17b7b}
.row-actions{display:flex;align-items:center;gap:6px}.mini{border:1px solid var(--line);background:white;padding:6px 9px;font-size:12px;color:#526171}.mini:hover{border-color:var(--gold);color:var(--ink)}.mini.primary{background:var(--navy);border-color:var(--navy);color:white}
.empty{text-align:center;padding:52px 18px;color:#8c969f;font-size:13px}.empty b{display:block;font:600 19px var(--serif);color:var(--ink);margin-bottom:6px}
.footer-note{font-size:12px;color:#a1a8ad;margin-top:14px}
.dialog{position:fixed;inset:0;background:#0c1725a8;display:none;align-items:center;justify-content:center;padding:18px;z-index:5}.dialog.open{display:flex}.modal{width:min(660px,100%);max-height:92vh;overflow:auto;background:var(--paper);box-shadow:0 22px 70px #0004}.modal-head{padding:22px 25px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center}.modal-head h2{font:600 22px var(--serif);margin:4px 0 0}.close{border:0;background:none;font-size:23px;color:#7d8790}
.form{padding:22px 25px}.field[hidden]{display:none!important}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}.field label{font-size:12px;font-weight:700;color:#5d6873}.field input,.field select,.field textarea{width:100%;border:1px solid #dedbd3;background:white;padding:11px 12px;font-size:13px;color:var(--ink);outline:none}.field textarea{min-height:88px;resize:vertical}.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--gold)}
.checks{display:flex;flex-wrap:wrap;gap:16px;padding:8px 0 16px}.check{display:flex;align-items:center;gap:7px;font-size:12px;color:#66727d}.check input{accent-color:var(--navy)}
.form-actions{display:flex;justify-content:space-between;gap:10px;padding-top:15px;border-top:1px solid var(--line)}.form-actions-right{display:flex;gap:8px}
.source-list{display:grid;gap:10px;margin:0 25px 20px}.source-item{border:1px solid var(--line);background:#fff;padding:13px}.source-item b{display:block;font:600 13px var(--serif)}.source-item small{display:block;color:var(--muted);font-size:12px;margin:4px 0}.source-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.source-status{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.7px}.source-status.verified{color:var(--green)}.source-status.rejected{color:var(--red)}.source-status.pending{color:var(--amber)}.source-empty{padding:18px;text-align:center;color:var(--muted);font-size:13px}.toast{position:fixed;bottom:23px;right:23px;background:var(--navy);color:white;padding:12px 17px;font-size:13px;box-shadow:0 10px 25px #0002;display:none;z-index:10;max-width:calc(100% - 46px)}.toast.show{display:block}
@media(max-width:850px){.shell{grid-template-columns:1fr}.sidebar{display:block;position:fixed;z-index:42;left:0;top:0;bottom:0;width:min(310px,84vw);overflow-y:auto;padding:82px 17px 28px;box-shadow:12px 0 35px #0002;transform:translateX(-110%);transition:transform .22s ease;visibility:hidden}.sidebar.open{transform:translateX(0);visibility:visible}.mobile-nav-toggle{display:inline-flex;align-items:center;justify-content:center;flex:0 0 38px;width:38px;height:38px;border:1px solid #ffffff55;background:transparent;color:#fff;font-size:22px;border-radius:3px}.mobile-nav-backdrop{display:block;position:fixed;z-index:41;inset:0;background:#101c2c88;opacity:0;visibility:hidden;transition:opacity .2s}.mobile-nav-backdrop.open{opacity:1;visibility:visible}.main{padding:28px 20px 50px}.stats{grid-template-columns:repeat(2,1fr)}.heading{align-items:flex-start}.toolbar{align-items:flex-start;flex-direction:column}.tools{width:100%}.search{width:100%}}
@media(max-width:520px){.topbar{height:62px;padding:0 12px;gap:9px}.brand{gap:8px;min-width:0}.brand-mark{width:31px;height:31px;flex:0 0 31px}.brand-name{white-space:nowrap}.top-right{gap:7px}.secure{display:none}#admin-email{display:none}.top-right .btn{padding:8px;font-size:12px}.shell{min-height:calc(100vh - 62px)}.top-right{font-size:12px}.brand-name{font-size:16px}.main{padding:24px 14px 40px}h1{font-size:29px}.heading{flex-direction:column}.heading>.btn{width:100%}.stats{gap:8px}.stat{padding:13px}.stat strong{font-size:23px}.tabs{gap:15px}.grid{grid-template-columns:1fr;gap:0}.form{padding:18px}.modal-head{padding:18px}.form-actions{flex-direction:column-reverse}.form-actions-right{width:100%}.form-actions-right .btn{flex:1}}
.version-history{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}.version-list{display:grid;gap:8px;margin-top:9px}.version-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px;border:1px solid var(--line);border-radius:8px;background:#fff}.version-row small{display:block;color:var(--muted);font-size:13px;margin-top:3px}.version-row .status{white-space:nowrap}.qc-panel{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:8px;background:#fbfaf7}.qc-panel h4{margin:0 0 8px}.qc-panel p{margin:5px 0;color:var(--muted);font-size:14px}.qc-pass{color:var(--green)}.qc-review{color:var(--amber)}.qc-fail{color:var(--red)}.qc-checks{display:grid;gap:5px;margin-top:8px}.qc-check{font-size:14px}.qc-check b{margin-right:5px}.readiness{background:#fff;border:1px solid var(--line);padding:18px 20px;margin:0 0 22px}.readiness-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}.readiness-head h2{font:600 19px var(--serif);margin:3px 0}.readiness-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.readiness-metric{padding:11px;background:#faf9f6;border:1px solid var(--line)}.readiness-metric small{display:block;color:var(--muted);font-size:12px;letter-spacing:.7px}.readiness-metric b{font:600 21px var(--serif)}.readiness-table{margin-top:14px;max-height:310px;overflow:auto;border-top:1px solid var(--line)}.readiness-item{display:grid;grid-template-columns:minmax(130px,1.3fr) minmax(220px,2fr) auto;align-items:center;gap:12px;padding:10px 2px;border-bottom:1px solid #efede8}.readiness-item b{font:600 14px var(--serif)}.readiness-item small{display:block;color:var(--muted);font-size:12px}.readiness-checks{display:flex;gap:5px;flex-wrap:wrap}.readiness-check{font-size:12px;padding:4px 6px;border-radius:20px;background:#f6eeee;color:var(--red)}.readiness-check.ok{background:#edf3ee;color:var(--green)}.readiness-empty{padding:15px;color:var(--muted);font-size:13px}@media(max-width:700px){.readiness-grid{grid-template-columns:repeat(3,1fr)}.readiness-item{grid-template-columns:1fr;gap:6px}}</style>
</head>
<body>
<header class="topbar"><button class="mobile-nav-toggle" id="mobile-nav-toggle" type="button" aria-label="Buka menu navigasi" aria-controls="admin-sidebar" aria-expanded="false">☰</button><a class="brand" href="/admin"><span class="brand-mark">365</span><span class="brand-name">ILMU 365<small>PUBLISHING CONSOLE</small></span></a><div class="top-right"><span class="secure"><i></i> Akses pentadbir disahkan</span><span id="admin-email">Admin</span><button id="admin-logout" class="btn btn-quiet" type="button">Log keluar</button></div></header>
<div id="auth-screen" style="position:fixed;inset:0;background:#f7f6f2;z-index:50;display:none;place-items:center;padding:20px"><form id="auth-form" style="width:min(420px,100%);background:#fff;border:1px solid #e8e5de;padding:28px"><div class="eyebrow">ILMU 365 · KESELAMATAN</div><h2 id="auth-title" style="font:600 26px Georgia;margin:10px 0">Log masuk pentadbir</h2><p id="auth-copy" class="sub">Akses khusus untuk pasukan penerbitan.</p><div class="field" id="bootstrap-key-field" hidden><label>Kunci bootstrap sekali guna</label><input id="bootstrap-key" type="password" autocomplete="off"></div><div class="field" id="auth-name-field" hidden><label>Nama pemilik</label><input id="auth-name" autocomplete="name"></div><div class="field"><label>E-mel</label><input id="auth-email" type="email" autocomplete="username" required></div><div class="field"><label>Kata laluan</label><input id="auth-password" type="password" autocomplete="current-password" minlength="9" required></div><button class="btn btn-primary" style="width:100%" id="auth-submit">Log masuk</button><p id="auth-error" style="color:#a34d4d;font-size:13px"></p></form></div><div class="mobile-nav-backdrop" id="mobile-nav-backdrop" aria-hidden="true"></div><div class="shell">
<aside class="sidebar" id="admin-sidebar"><div class="side-label">PENGURUSAN</div><button class="side-link active" id="catalog-nav" type="button"><span class="side-icon">▤</span>Katalog buku</button><button class="side-link" id="authors-nav" type="button"><span class="side-icon">♙</span>Pengurusan penulis</button><button class="side-link" id="review-nav"><span class="side-icon">◷</span>Semakan editorial</button><button class="side-link" type="button" id="orders-nav"><span class="side-icon">▣</span>Pesanan & pembayaran</button><div class="side-label" style="margin-top:29px">SISTEM</div><button class="side-link" type="button" id="audit-nav"><span class="side-icon">⌁</span>Log aktiviti</button><div class="side-note"><b>Aliran penerbitan</b>Draf → Semakan → Diluluskan → Diterbitkan. Setiap buku memerlukan pengesahan hak cipta dan kelulusan editorial.</div></aside>
<main class="main">
<div id="catalog-page">
<div class="breadcrumb">ILMU 365 <span>/</span> PENGURUSAN KANDUNGAN</div>
<div class="heading"><div><div class="eyebrow">PUSAT PENERBITAN</div><h1>Pengurusan katalog</h1><p class="sub">Urus manuskrip, semakan editorial dan penerbitan buku dalam satu ruang.</p></div><button class="btn btn-primary" id="new-book">＋ Buku baharu</button></div>
<section class="readiness" aria-labelledby="readiness-title"><div class="readiness-head"><div><div class="eyebrow">PINTU KAWALAN PENERBITAN</div><h2 id="readiness-title">Publishing readiness</h2><p class="sub">Semua prasyarat penerbitan dipantau dalam satu paparan.</p></div><button class="btn btn-quiet" id="readiness-refresh" type="button">Muat semula</button></div><div class="readiness-grid"><div class="readiness-metric"><small>SIAP UNTUK PENERBITAN</small><b id="ready-count">—</b></div><div class="readiness-metric"><small>PERLU TINDAKAN</small><b id="blocked-count">—</b></div><div class="readiness-metric"><small>JUMLAH REKOD</small><b id="readiness-total">—</b></div></div><div class="readiness-table" id="readiness-items"><div class="readiness-empty">Memuatkan status kesiapsiagaan…</div></div></section>
<section class="stats" aria-label="Ringkasan katalog"><div class="stat"><small>JUMLAH BUKU</small><strong id="stat-total">—</strong><span>Semua rekod katalog</span></div><div class="stat"><small>DALAM DRAF</small><strong id="stat-draft">—</strong><span>Belum dihantar untuk semakan</span></div><div class="stat"><small>SEMAKAN EDITORIAL</small><strong id="stat-review">—</strong><span>Menunggu kelulusan</span></div><div class="stat"><small>DITERBITKAN</small><strong id="stat-published">—</strong><span>Dipaparkan kepada pembaca</span></div></section>
<section class="panel"><div class="toolbar"><div class="tabs" id="tabs"><button class="tab active" data-status="all">Semua</button><button class="tab" data-status="draft">Draf</button><button class="tab" data-status="review">Semakan</button><button class="tab" data-status="approved">Diluluskan</button><button class="tab" data-status="published">Diterbitkan</button><button class="tab" data-status="archived">Arkib</button></div><div class="tools"><input class="search" id="search" type="search" placeholder="Cari tajuk atau penulis..." aria-label="Cari buku"></div></div>
<div class="table-wrap"><table><thead><tr><th>BUKU / PENULIS</th><th>KATEGORI</th><th>HARGA</th><th>STATUS</th><th>KEMAS KINI</th><th>TINDAKAN</th></tr></thead><tbody id="book-rows"></tbody></table><div class="empty" id="empty" hidden><b>Belum ada rekod</b>Tambah buku baharu untuk memulakan katalog.</div></div></section>
<p class="footer-note">ILMU 365 · Semua perubahan pentadbir direkodkan dalam audit log.</p>
</div>
<section id="authors-page" hidden>
<div class="breadcrumb">ILMU 365 <span>/</span> PENGURUSAN PENULIS</div>
<div class="heading"><div><div class="eyebrow">PENGURUSAN PENGARANG</div><h1>Pengurusan penulis</h1><p class="sub">Semak permohonan dan urus status profil penulis secara berasingan daripada katalog buku.</p></div><button class="btn btn-quiet" id="authors-refresh" type="button">Muat semula</button></div>
<div class="stats"><div class="stat"><small>MENUNGGU KELULUSAN</small><strong id="authors-pending-count">—</strong><span>Permohonan baharu</span></div><div class="stat"><small>PENULIS AKTIF</small><strong id="authors-active-count">—</strong><span>Boleh ditugaskan kepada buku</span></div><div class="stat"><small>DITOLAK</small><strong id="authors-rejected-count">—</strong><span>Permohonan tidak diluluskan</span></div><div class="stat"><small>DIGANTUNG</small><strong id="authors-suspended-count">—</strong><span>Profil digantung</span></div></div>
<section class="panel"><div class="toolbar"><div class="tabs" id="author-tabs"><button class="tab active" type="button" data-author-status="pending">Menunggu kelulusan</button><button class="tab" type="button" data-author-status="active">Aktif</button><button class="tab" type="button" data-author-status="rejected">Ditolak</button><button class="tab" type="button" data-author-status="suspended">Digantung</button><button class="tab" type="button" data-author-status="all">Semua</button></div><div class="tools"><input class="search" id="author-search" type="search" placeholder="Cari nama atau e-mel…" aria-label="Cari penulis"></div></div><div id="author-cards" class="source-list"><div class="source-empty">Memuatkan permohonan penulis…</div></div></section>
<p class="footer-note">Kelulusan profil penulis tidak menerbitkan buku secara automatik. Buku tetap melalui aliran semakan dan penerbitan katalog.</p>
</section>
</main></div>
<div class="dialog" id="editor"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="form-title"><div class="modal-head"><div><div class="eyebrow">REKOD PENERBITAN</div><h2 id="form-title">Tambah buku</h2></div><button class="close" id="close-editor" aria-label="Tutup">×</button></div><form class="form" id="book-form"><div class="grid"><div class="field"><label for="title">Tajuk buku *</label><input id="title" name="title" maxlength="180" required></div><div class="field"><label for="author">Penulis *</label><input id="author" name="author" maxlength="120" required></div></div><div class="grid"><div class="field"><label for="category">Kategori *</label><select id="category" name="category_slug" required></select></div><div class="field"><label for="price">Harga (RM)</label><input id="price" name="price" type="number" min="0" max="1000000" step=".01" placeholder="Kosong = belum ditetapkan"></div><div class="field"><label for="royalty-rate">Kadar royalti penulis (%)</label><input id="royalty-rate" type="number" min="0" max="100" step=".01" value="70" placeholder="70" required><small class="sub">Default 70% untuk penulis dan 30% untuk ILMU365. Admin boleh ubah kadar khusus bagi buku ini. Kadar jualan disimpan sebagai rekod sejarah.</small></div></div><div class="field"><label for="cover-file">Kulit buku / cover (JPEG, PNG atau WebP · maksimum 8 MB)</label><input id="cover-file" type="file" accept="image/jpeg,image/png,image/webp"><img id="cover-preview" alt="Pratonton kulit buku" hidden style="display:block;max-width:150px;max-height:210px;object-fit:contain;border:1px solid var(--line);padding:5px;background:#fff"><small style="color:var(--muted);font-size:12px">Cover disimpan dalam R2 dan dipaparkan pada storefront selepas dimuat naik.</small></div><div class="field" id="ebook-panel"><label for="ebook-file">Fail manuskrip PDF (storan peribadi · maksimum 25 MB)</label><input id="ebook-file" type="file" accept="application/pdf,.pdf"><small id="ebook-status" style="color:var(--muted);font-size:12px">Belum dimuat naik</small><button class="btn btn-quiet" type="button" id="upload-ebook">Muat naik versi baharu</button><div class="version-history"><b>Sejarah versi manuskrip</b><div id="ebook-versions" class="version-list">Memuatkan versi…</div><section id="ebook-qc" class="qc-panel" aria-live="polite"><b>Quality Control</b><p>Pilih versi untuk melihat laporan pemeriksaan.</p></section></div></div><div class="field"><label for="author-profile">Profil penulis (pilihan)</label><select id="author-profile" name="author_profile_id"><option value="">ILMU365 / belum ditugaskan</option></select><small class="sub">Hanya profil penulis yang telah aktif boleh dipilih. Penulis akan menerima notis e-mel apabila buku terjual.</small></div><div class="field"><label for="description">Sinopsis / deskripsi</label><textarea id="description" name="description" maxlength="5000"></textarea></div><div class="field"><label for="notes">Nota editorial (dalaman)</label><textarea id="notes" name="editorial_notes" maxlength="5000"></textarea></div><div class="checks"><label class="check"><input id="rights" type="checkbox"> Hak cipta disahkan</label><label class="check"><input id="editorial" type="checkbox"> Semakan editorial diluluskan</label><label class="check"><input id="featured" type="checkbox"> Pilihan editorial</label></div><div class="form-actions"><button class="btn btn-quiet" type="button" id="cancel-editor">Batal</button><div class="form-actions-right"><button class="btn btn-quiet" type="button" id="save-draft">Simpan draf</button><button class="btn btn-primary" type="submit" id="save-book">Simpan</button></div></div></form></section></div>
<div class="dialog" id="sources-dialog"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="sources-title"><div class="modal-head"><div><div class="eyebrow">SEMAKAN FAKTA & RUJUKAN</div><h2 id="sources-title">Sumber editorial</h2><p class="sub" id="sources-book-title"></p></div><button class="close" id="close-sources" aria-label="Tutup">×</button></div><div class="source-list" id="source-list"><div class="source-empty">Memuatkan sumber…</div></div><form class="form" id="source-form"><div class="eyebrow" style="margin-bottom:13px">TAMBAH RUJUKAN</div><div class="grid"><div class="field"><label for="source-type">Jenis sumber *</label><select id="source-type" required><option value="law">Undang-undang</option><option value="government">Kerajaan</option><option value="court">Mahkamah</option><option value="academic">Akademik</option><option value="news">Berita</option><option value="book">Buku</option><option value="official_document">Dokumen rasmi</option><option value="other">Lain-lain</option></select></div><div class="field"><label for="source-title">Tajuk sumber *</label><input id="source-title" maxlength="240" required></div></div><div class="grid"><div class="field"><label for="source-publisher">Penerbit / organisasi</label><input id="source-publisher" maxlength="180"></div><div class="field"><label for="source-date">Tarikh penerbitan</label><input id="source-date" type="text" placeholder="YYYY-MM-DD"></div></div><div class="field"><label for="source-url">URL rujukan *</label><input id="source-url" type="url" maxlength="2048" placeholder="https://" required></div><div class="field"><label for="source-notes">Nota semakan awal</label><textarea id="source-notes" maxlength="4000"></textarea></div><div class="form-actions"><span class="sub">Sumber baharu bermula sebagai Pending.</span><div class="form-actions-right"><button class="btn btn-primary" type="submit" id="add-source">Tambah sumber</button></div></div></form></section></div><div class="dialog" id="audit-dialog"><section class="modal" style="width:min(1000px,100%)" role="dialog" aria-modal="true" aria-labelledby="audit-title"><div class="modal-head"><div><div class="eyebrow">JEJAK TADBIR URUS</div><h2 id="audit-title">Log aktiviti pentadbir</h2><p class="sub">Rekod tindakan pentadbir yang disimpan oleh sistem.</p></div><button class="close" id="close-audit" aria-label="Tutup">×</button></div><div class="toolbar"><div class="tools" style="width:100%;flex-wrap:wrap"><input class="search" id="audit-action-filter" placeholder="Tapis tindakan…" aria-label="Tapis tindakan"><select class="search" id="audit-resource-filter" aria-label="Jenis rekod"><option value="">Semua jenis rekod</option><option value="book">Buku</option><option value="editorial_source">Sumber editorial</option></select><button class="btn btn-quiet" id="audit-refresh" type="button">Muat semula</button></div></div><div class="table-wrap" style="max-height:58vh;overflow:auto"><table style="min-width:760px"><thead><tr><th>MASA</th><th>PENTADBIR</th><th>TINDAKAN</th><th>JENIS</th><th>ID REKOD</th><th>BUTIRAN</th></tr></thead><tbody id="audit-rows"><tr><td colspan="6" class="empty">Memuatkan log…</td></tr></tbody></table></div><div class="form-actions" style="margin:0 25px 18px"><span class="sub" id="audit-count">—</span><div class="form-actions-right"><button class="btn btn-quiet" id="audit-prev" type="button">Sebelumnya</button><button class="btn btn-quiet" id="audit-next" type="button">Seterusnya</button></div></div></section></div><div class="dialog" id="orders-dialog"><section class="modal" style="width:min(1120px,100%)" role="dialog" aria-modal="true" aria-labelledby="orders-title"><div class="modal-head"><div><div class="eyebrow">OPERASI PERDAGANGAN</div><h2 id="orders-title">Pesanan & pembayaran</h2><p class="sub">Pemantauan rekod pesanan dan status pembayaran ToyyibPay. Paparan ini tidak mengubah transaksi.</p></div><button class="close" id="close-orders" aria-label="Tutup">×</button></div><div class="form" style="padding:16px 25px;border-bottom:1px solid var(--line)"><div class="grid"><div class="field"><label for="payment-mode-select">Mod pembayaran storefront</label><select id="payment-mode-select"><option value="sandbox">Sandbox · Ujian</option><option value="production">Production · Bayaran sebenar</option></select><small id="payment-mode-readiness" class="sub">Memuatkan konfigurasi gateway…</small></div><div class="field"><label>Persekitaran aktif</label><strong id="payment-mode-active">—</strong><small class="sub">Mod ini digunakan untuk checkout baharu. Pesanan sedia ada kekal menggunakan mod asal.</small></div></div><div class="form-actions" style="margin:0"><span class="sub" id="payment-mode-help">Hanya Super Admin boleh menukar mod. Mod tidak boleh diaktifkan tanpa credential dan Category Code yang lengkap.</span><button class="btn btn-primary" id="payment-mode-save" type="button">Simpan mod</button></div></div><div class="form" style="padding-bottom:12px"><div class="readiness-grid"><div class="readiness-metric"><small>JUMLAH PESANAN</small><b id="orders-total">—</b></div><div class="readiness-metric"><small>JUMLAH BERJAYA</small><b id="orders-paid-total">—</b><small id="orders-paid-count"></small></div><div class="readiness-metric"><small>MENUNGGU BAYARAN</small><b id="orders-pending-total">—</b><small id="orders-pending-count"></small></div></div></div><div class="toolbar"><div class="tools" style="width:100%;flex-wrap:wrap"><input class="search" id="orders-search" placeholder="Cari ID, pelanggan, e-mel atau Bill Code…" aria-label="Cari pesanan"><select class="search" id="orders-status"><option value="">Semua status</option><option value="pending">Menunggu</option><option value="paid">Berjaya</option><option value="failed">Gagal</option><option value="cancelled">Dibatalkan</option><option value="refunded">Refund</option></select><button class="btn btn-quiet" id="gateway-diagnostic" type="button">Diagnostik ToyyibPay</button><button class="btn btn-quiet" id="orders-refresh" type="button">Muat semula</button></div></div><div class="table-wrap" style="max-height:58vh;overflow:auto"><table style="min-width:1050px"><thead><tr><th>TARIKH</th><th>ID / PELANGGAN</th><th>ITEM</th><th>JUMLAH</th><th>STATUS</th><th>BILL CODE</th><th>RUJUKAN BAYARAN</th><th>REKONSILIASI</th></tr></thead><tbody id="orders-rows"><tr><td colspan="8" class="empty">Memuatkan pesanan…</td></tr></tbody></table></div><div class="form-actions" style="margin:0 25px 18px"><span class="sub" id="orders-count">—</span><div class="form-actions-right"><button class="btn btn-quiet" id="orders-prev" type="button">Sebelumnya</button><button class="btn btn-quiet" id="orders-next" type="button">Seterusnya</button></div></div></section></div><div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>
(function(){
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const state={books:[],categories:[],authorProfiles:[],readiness:[],filter:"all",query:"",editing:null};
const statusNames={draft:"Draf",review:"Semakan",approved:"Diluluskan",published:"Diterbitkan",archived:"Arkib"};
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=minor=>new Intl.NumberFormat("ms-MY",{style:"currency",currency:"MYR"}).format((Number(minor)||0)/100);
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
let adminToken=sessionStorage.getItem("ilmu365_admin_token")||"";let bootstrapMode=false;
async function api(path,options){const headers={"content-type":"application/json",...(options&&options.headers||{})};if(adminToken)headers.authorization="Bearer "+adminToken;const response=await fetch(path,{...options,headers});const data=await response.json().catch(()=>({}));if(response.status===401&&path.startsWith("/api/admin/")&&!path.includes("/auth/")){adminToken="";sessionStorage.removeItem("ilmu365_admin_token");showAuth(false);throw new Error("Sesi tamat. Sila log masuk semula.")}if(!response.ok){const error=new Error(data.error||data.diagnostic||"Permintaan tidak berjaya.");error.data=data;error.status=response.status;throw error}return data}
function showAuth(bootstrap){bootstrapMode=bootstrap;$("#auth-screen").style.display="grid";$("#auth-title").textContent=bootstrap?"Daftar pemilik pertama":"Log masuk pentadbir";$("#auth-copy").textContent=bootstrap?"Cipta akaun super admin. Bootstrap hanya dibuka sekali dan akan tertutup selepas akaun diwujudkan.":"Akses khusus untuk pasukan penerbitan.";$("#bootstrap-key-field").hidden=!bootstrap;$("#auth-name-field").hidden=!bootstrap;$("#auth-submit").textContent=bootstrap?"Cipta super admin":"Log masuk";$("#auth-error").textContent="";$("#auth-password").autocomplete=bootstrap?"new-password":"current-password"}
async function startAuth(){const status=await fetch("/api/admin/auth/status").then(r=>r.json());if(!adminToken){showAuth(status.bootstrap_required);return false}try{const me=await api("/api/admin/auth/me");$("#admin-email").textContent=me.user.email;$("#auth-screen").style.display="none";return true}catch{adminToken="";sessionStorage.removeItem("ilmu365_admin_token");showAuth(status.bootstrap_required);return false}}
$("#auth-form").addEventListener("submit",async event=>{event.preventDefault();const payload={email:$("#auth-email").value.trim(),password:$("#auth-password").value};if(bootstrapMode){payload.bootstrap_secret=$("#bootstrap-key").value;payload.name=$("#auth-name").value.trim()}try{const endpoint=bootstrapMode?"/api/admin/auth/bootstrap":"/api/admin/auth/login";const response=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Pengesahan gagal.");adminToken=data.token;sessionStorage.setItem("ilmu365_admin_token",adminToken);$("#admin-email").textContent=data.user.email;$("#auth-screen").style.display="none";await init()}catch(error){$("#auth-error").textContent=error.message}});

$("#admin-logout").addEventListener("click",async()=>{try{await api("/api/admin/auth/logout",{method:"POST"})}catch{}adminToken="";sessionStorage.removeItem("ilmu365_admin_token");showAuth(false)});

async function load(){const [books,categories,authors]=await Promise.all([api("/api/admin/books"),api("/api/categories"),api("/api/admin/authors")]);state.books=books.books||[];state.categories=categories.categories||[];state.authorProfiles=authors.authors||[];render();await loadReadiness()}
async function loadReadiness(){
 const list=$("#readiness-items");if(!list)return;list.innerHTML='<div class="readiness-empty">Memuatkan status kesiapsiagaan…</div>';
 try{
  const data=await api("/api/admin/readiness");const summary=data.summary||{};state.readiness=data.items||[];
  $("#ready-count").textContent=summary.ready??0;$("#blocked-count").textContent=summary.blocked??0;$("#readiness-total").textContent=summary.total??0;
  list.innerHTML=state.readiness.length?state.readiness.map(item=>'<div class="readiness-item"><div><b>'+escapeHtml(item.title)+'</b><small>'+escapeHtml(statusNames[item.status]||item.status)+'</small></div><div class="readiness-checks">'+item.checks.map(check=>'<span class="readiness-check '+(check.passed?'ok':'')+'" title="'+escapeHtml(check.detail||check.label)+'">'+(check.passed?'✓ ':'! ')+escapeHtml(check.label)+'</span>').join('')+'</div><button class="mini" data-readiness-edit="'+escapeHtml(item.id)+'">Semak</button></div>').join(''):'<div class="readiness-empty">Tiada rekod buku.</div>';
  $$("[data-readiness-edit]").forEach(button=>button.addEventListener("click",()=>openEditor(button.dataset.readinessEdit)));
 }catch(error){list.innerHTML='<div class="readiness-empty">'+escapeHtml(error.message)+'</div>'}
}
function filtered(){return state.books.filter(book=>(state.filter==="all"||book.status===state.filter)&&(!state.query||[book.title,book.author,book.category].join(" ").toLowerCase().includes(state.query)))}
function render(){
$("#stat-total").textContent=state.books.length;
$("#stat-draft").textContent=state.books.filter(b=>b.status==="draft").length;
$("#stat-review").textContent=state.books.filter(b=>b.status==="review").length;
$("#stat-published").textContent=state.books.filter(b=>b.status==="published").length;
$$(".tab").forEach(tab=>tab.classList.toggle("active",tab.dataset.status===state.filter));
const books=filtered();
$("#book-rows").innerHTML=books.map(book=>{
let actions='<button class="mini" data-edit="'+escapeHtml(book.id)+'">Edit</button><button class="mini" data-sources="'+escapeHtml(book.id)+'">Sumber</button>';
if(book.status==="draft")actions+='<button class="mini primary" data-transition="'+escapeHtml(book.id)+'" data-next="review">Hantar semakan</button>';
if(book.status==="review")actions+='<button class="mini primary" data-transition="'+escapeHtml(book.id)+'" data-next="approved">Luluskan</button>';
if(book.status==="approved")actions+='<button class="mini primary" data-transition="'+escapeHtml(book.id)+'" data-next="published">Terbitkan</button>';
if(book.status==="published")actions+='<button class="mini" data-transition="'+escapeHtml(book.id)+'" data-next="archived">Arkibkan</button>';
actions+='<button class="mini" data-god-mode="'+escapeHtml(book.id)+'">God Mode</button>';
const coverMarkup=book.cover_path?'<img class="book-cover" data-cover-thumbnail alt="Kulit buku: '+escapeHtml(book.title)+'" src="/api/books/'+encodeURIComponent(book.id)+'/cover?v='+encodeURIComponent(book.updated_at||"")+'&size=thumbnail">':'<span class="book-cover-placeholder" role="img" aria-label="Tiada kulit buku">Tiada cover</span>';
 return '<tr><td><div class="book-cell">'+coverMarkup+'<div class="book-meta"><b>'+escapeHtml(book.title)+'</b><small>'+escapeHtml(book.author)+'</small></div></div></td><td><span class="category">'+escapeHtml(book.category)+'</span></td><td><span class="price">'+(Number(book.price_set)===1?money(book.price_minor):'Belum ditetapkan')+'</span></td><td><span class="status '+escapeHtml(book.status)+'">'+escapeHtml(statusNames[book.status]||book.status)+'</span></td><td>'+new Date(book.updated_at).toLocaleDateString("ms-MY")+'</td><td><div class="row-actions">'+actions+'</div></td></tr>';
}).join("");
$("#empty").hidden=books.length>0;
$("#book-rows").parentElement.querySelector("thead").hidden=books.length===0;
$$("#book-rows img[data-cover-thumbnail]").forEach(image=>image.addEventListener("error",()=>{const placeholder=document.createElement("span");placeholder.className="book-cover-placeholder";placeholder.textContent="Cover tiada";placeholder.setAttribute("role","img");placeholder.setAttribute("aria-label","Kulit buku tidak dapat dimuatkan");image.replaceWith(placeholder)},{once:true}));
 $$("[data-edit]").forEach(button=>button.addEventListener("click",()=>openEditor(button.dataset.edit)));
$$("[data-sources]").forEach(button=>button.addEventListener("click",()=>openSources(button.dataset.sources)));
$$("[data-transition]").forEach(button=>button.addEventListener("click",()=>transition(button.dataset.transition,button.dataset.next)));
$$("[data-god-mode]").forEach(button=>button.addEventListener("click",()=>godModeTransition(button.dataset.godMode)));
}

let auditOffset=0,auditTotal=0;
function formatAuditDetails(raw){
 try{const parsed=JSON.parse(raw||"{}");const text=JSON.stringify(parsed);return text.length>220?text.slice(0,217)+"…":text}
 catch{return String(raw||"").slice(0,220)}
}
async function loadAudit(){
 const rows=$("#audit-rows");rows.innerHTML='<tr><td colspan="6" class="empty">Memuatkan log…</td></tr>';
 const params=new URLSearchParams({limit:"50",offset:String(auditOffset)});
 if($("#audit-action-filter").value.trim())params.set("action",$("#audit-action-filter").value.trim());
 if($("#audit-resource-filter").value)params.set("resource_type",$("#audit-resource-filter").value);
 try{
  const data=await api("/api/admin/audit?"+params.toString());auditTotal=Number(data.pagination?.total||0);
  const entries=data.entries||[];
  rows.innerHTML=entries.length?entries.map(entry=>'<tr><td>'+escapeHtml(new Date(entry.created_at).toLocaleString("ms-MY"))+'</td><td>'+escapeHtml(entry.actor_email)+'</td><td><b>'+escapeHtml(entry.action)+'</b></td><td>'+escapeHtml(entry.resource_type)+'</td><td><small>'+escapeHtml(entry.resource_id)+'</small></td><td><small>'+escapeHtml(formatAuditDetails(entry.details_json))+'</small></td></tr>').join(''):'<tr><td colspan="6" class="empty">Tiada rekod untuk penapis ini.</td></tr>';
  $("#audit-count").textContent=auditTotal?(auditOffset+1)+"–"+Math.min(auditOffset+entries.length,auditTotal)+" daripada "+auditTotal+" rekod":"0 rekod";
  $("#audit-prev").disabled=auditOffset===0;$("#audit-next").disabled=auditOffset+entries.length>=auditTotal;
 }catch(error){rows.innerHTML='<tr><td colspan="6" class="empty">'+escapeHtml(error.message)+'</td></tr>'}
}
function openAudit(){closeMobileNav();auditOffset=0;$("#audit-dialog").classList.add("open");loadAudit()}
function closeAudit(){$("#audit-dialog").classList.remove("open")}
$("#audit-nav").addEventListener("click",openAudit);
$("#close-audit").addEventListener("click",closeAudit);
$("#audit-dialog").addEventListener("click",event=>{if(event.target.id==="audit-dialog")closeAudit()});
$("#audit-refresh").addEventListener("click",()=>{auditOffset=0;loadAudit()});
$("#audit-action-filter").addEventListener("keydown",event=>{if(event.key==="Enter"){auditOffset=0;loadAudit()}});
$("#audit-resource-filter").addEventListener("change",()=>{auditOffset=0;loadAudit()});
$("#audit-prev").addEventListener("click",()=>{auditOffset=Math.max(0,auditOffset-50);loadAudit()});
$("#audit-next").addEventListener("click",()=>{auditOffset+=50;loadAudit()});

let ordersOffset=0,ordersTotal=0;
const orderStatusNames={pending:"Menunggu bayaran",paid:"Berjaya",failed:"Gagal",cancelled:"Dibatalkan",refunded:"Refund"};
async function loadPaymentMode(){
 const select=$("#payment-mode-select"),save=$("#payment-mode-save"),help=$("#payment-mode-readiness"),active=$("#payment-mode-active");
 try{
  const data=await api("/api/admin/payments/mode");
  select.value=data.mode||"sandbox";active.textContent=(data.mode||"").toUpperCase();
  help.textContent="Sandbox: "+(data.sandbox_ready?"Credential lengkap":"Belum lengkap")+" · Production: "+(data.production_ready?"Credential lengkap":"Belum lengkap");
  select.dataset.sandboxReady=String(Boolean(data.sandbox_ready));select.dataset.productionReady=String(Boolean(data.production_ready));
  save.disabled=false;
 }catch(error){help.textContent=error.message;save.disabled=true}
}
async function savePaymentMode(){
 const select=$("#payment-mode-select"),button=$("#payment-mode-save"),mode=select.value;
 const ready=select.dataset[mode+"Ready"]==="true";
 if(!ready){toast("Credential dan Category Code untuk "+mode+" belum lengkap. Mod tidak ditukar.");return}
 const warning=mode==="production"?"AMARAN: Mod Production akan mengarahkan checkout baharu kepada pembayaran sebenar ToyyibPay. Teruskan?":"Tukar checkout baharu ke ToyyibPay Sandbox?";
 if(!confirm(warning))return;
 button.disabled=true;button.textContent="Menyimpan…";
 try{const result=await api("/api/admin/payments/mode",{method:"PUT",body:JSON.stringify({mode})});$("#payment-mode-active").textContent=result.mode.toUpperCase();toast("Mod pembayaran berjaya ditukar kepada "+result.mode.toUpperCase()+".");await loadPaymentMode()}
 catch(error){toast(error.message);await loadPaymentMode()}
 finally{button.disabled=false;button.textContent="Simpan mod"}
}
async function loadOrders(){
 const rows=$("#orders-rows");rows.innerHTML='<tr><td colspan="7" class="empty">Memuatkan pesanan…</td></tr>';
 const params=new URLSearchParams({limit:"50",offset:String(ordersOffset)});
 if($("#orders-search").value.trim())params.set("q",$("#orders-search").value.trim());
 if($("#orders-status").value)params.set("status",$("#orders-status").value);
 try{
  const data=await api("/api/admin/orders?"+params.toString());const summary=data.summary||{};ordersTotal=Number(data.pagination?.total||0);
  $("#orders-total").textContent=summary.total_orders??0;
  $("#orders-paid-total").textContent=money(summary.paid_amount_minor||0);
  $("#orders-paid-count").textContent=(summary.paid_orders||0)+" pesanan disahkan";
  $("#orders-pending-total").textContent=money(summary.pending_amount_minor||0);
  $("#orders-pending-count").textContent=(summary.pending_orders||0)+" pesanan menunggu";
  const orders=data.orders||[];
  rows.innerHTML=orders.length?orders.map(order=>'<tr><td>'+escapeHtml(new Date(order.created_at).toLocaleString("ms-MY"))+'</td><td><b>'+escapeHtml(order.id)+'</b><small style="display:block;color:#8c959d;margin-top:4px">'+escapeHtml(order.customer_name)+' · '+escapeHtml(order.customer_email)+'</small></td><td>'+escapeHtml(order.item_titles||"—")+'<small style="display:block;color:#8c959d;margin-top:4px">'+Number(order.item_count||0)+' item</small></td><td><b>'+money(order.subtotal_minor)+'</b></td><td><span class="status '+(order.status==="paid"?"approved":order.status==="pending"?"review":order.status==="refunded"?"archived":"")+'">'+escapeHtml(orderStatusNames[order.status]||order.status)+'</span><small style="display:block;color:#8c959d;margin-top:4px">'+escapeHtml(String(order.payment_mode||"legacy").toUpperCase())+'</small>'+(order.paid_at?'<small style="display:block;color:#8c959d;margin-top:4px">'+escapeHtml(new Date(order.paid_at).toLocaleString("ms-MY"))+'</small>':'')+'</td><td><small>'+escapeHtml(order.bill_code||"Belum dijana")+'</small></td><td><small>'+escapeHtml(order.payment_reference||"—")+'</small></td><td>'+(order.bill_code?'<button class="mini" type="button" data-reconcile="'+escapeHtml(order.id)+'">Semak gateway</button>':'<small>Tiada bil</small>')+'</td></tr>').join(""):'<tr><td colspan="8" class="empty">Tiada pesanan untuk penapis ini.</td></tr>';
  document.querySelectorAll("[data-reconcile]").forEach(button=>button.addEventListener("click",()=>reconcileOrder(button.dataset.reconcile,button)));
  $("#orders-count").textContent=ordersTotal?(ordersOffset+1)+"–"+Math.min(ordersOffset+orders.length,ordersTotal)+" daripada "+ordersTotal+" pesanan":"0 pesanan";
  $("#orders-prev").disabled=ordersOffset===0;$("#orders-next").disabled=ordersOffset+orders.length>=ordersTotal;
 }catch(error){rows.innerHTML='<tr><td colspan="8" class="empty">'+escapeHtml(error.message)+'</td></tr>'}
}
async function reconcileOrder(orderId,button){
 button.disabled=true;button.textContent="Menyemak…";
 try{
  const result=await api("/api/admin/orders/"+encodeURIComponent(orderId)+"/reconcile");
  const labels={matched:"Padan",gateway_paid_database_unsettled:"Gateway berjaya · rekod belum paid",database_paid_gateway_unconfirmed:"Rekod paid · gateway belum sah",reference_mismatch:"Rujukan tidak sepadan",no_successful_transaction:"Tiada transaksi berjaya"};
  const detail=(result.transactions||[]).map(item=>(item.status||"—")+" · Amaun "+(item.amount_minor==null?"tidak diketahui":money(item.amount_minor))+" · Caj "+(item.transaction_fee_minor==null?"tidak dipulangkan":money(item.transaction_fee_minor))+" · chargeOn "+(item.charge_on||"tiada") +" · Amaun sepadan "+(item.amount_matches?"YA":"TIDAK")+" · Rujukan "+(item.external_reference||item.reference||"tiada")).join("\n")||"Tiada rekod transaksi daripada ToyyibPay.";
  const summary="Keputusan rekonsiliasi: "+(labels[result.reconciliation]||result.reconciliation)+"\nStatus database: "+(result.database_status||"—")+"\nJumlah buku: "+money(result.expected_amount_minor)+"\nTransaksi berjaya sepadan: "+result.successful_matching_transactions+"\n\nButiran transaksi ToyyibPay:\n"+detail;
  if(result.reconciliation==="gateway_paid_database_unsettled"&&window.confirm(summary+"\n\nToyyibPay mengesahkan bayaran berjaya. Sahkan pesanan ini dan aktifkan akses My Library? Sistem akan menyemak semula transaksi terus dengan ToyyibPay sebelum mengubah status.")){
   button.textContent="Mengesahkan…";
   const settled=await api("/api/admin/orders/"+encodeURIComponent(orderId)+"/settle",{method:"POST",body:"{}"});
   if(settled.paid){toast("Bayaran disahkan. Entitlement My Library telah diproses.");await loadOrders();return}
   alert("Pesanan belum dapat disahkan: "+(settled.error||"Transaksi tidak sepadan."));
  }else{
   alert(summary+"\n\nSemakan sahaja; tiada perubahan dibuat.");
  }
 }catch(error){toast(error.message)}
 finally{button.disabled=false;button.textContent="Semak gateway"}
}

let authorFilter="pending";
function renderAuthors(){
 const list=$("#author-cards"),authors=state.authorProfiles||[];if(!list)return;
 const count=status=>authors.filter(item=>item.status===status).length;
 $("#authors-pending-count").textContent=count("pending");$("#authors-active-count").textContent=count("active");$("#authors-rejected-count").textContent=count("rejected");$("#authors-suspended-count").textContent=count("suspended");
 const query=$("#author-search").value.trim().toLowerCase();
 const visible=authors.filter(item=>(authorFilter==="all"||item.status===authorFilter)&&(!query||[item.display_name,item.email,item.bio].join(" ").toLowerCase().includes(query)));
 $$("[data-author-status]").forEach(tab=>tab.classList.toggle("active",tab.dataset.authorStatus===authorFilter));
 const labels={pending:"Menunggu kelulusan",active:"Aktif",rejected:"Ditolak",suspended:"Digantung"};
 list.innerHTML=visible.length?visible.map(item=>{
  const balance=Number(item.royalty_earned_minor||0)-Number(item.royalty_paid_minor||0);
  const actions=item.status==="pending"?'<button class="mini primary" data-author-action="'+escapeHtml(item.id)+'" data-next="active">Luluskan</button><button class="mini" data-author-action="'+escapeHtml(item.id)+'" data-next="rejected">Tolak</button>':item.status==="active"?'<button class="mini" data-author-action="'+escapeHtml(item.id)+'" data-next="suspended">Gantung</button>'+(balance>0?'<button class="mini primary" data-author-payout="'+escapeHtml(item.id)+'">Rekod bayaran royalti</button>':""):'<button class="mini primary" data-author-action="'+escapeHtml(item.id)+'" data-next="active">Aktifkan semula</button>';
  return '<article class="source-item"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b>'+escapeHtml(item.display_name||"Nama belum ditetapkan")+'</b><small>'+escapeHtml(item.email||"—")+'</small></div><span class="source-status '+(item.status==="active"?"verified":item.status==="pending"?"pending":"rejected")+'">'+escapeHtml(labels[item.status]||item.status)+'</span></div><p style="margin:10px 0 4px;font-size:13px;white-space:pre-wrap">'+escapeHtml(item.bio||"Tiada biodata diberikan.")+'</p>'+(item.status==="active"?'<small>Royalti terkumpul: '+money(item.royalty_earned_minor||0)+' · Dibayar: '+money(item.royalty_paid_minor||0)+' · Baki: <b>'+money(balance)+'</b></small>':"")+'<small>Permohonan: '+escapeHtml(item.created_at?new Date(item.created_at).toLocaleString("ms-MY"):"Tarikh tidak tersedia")+'</small><div class="source-actions">'+actions+'</div></article>';
 }).join(""):'<div class="source-empty">'+(authorFilter==="pending"?"Tiada permohonan penulis yang menunggu kelulusan.":"Tiada profil penulis untuk paparan ini.")+'</div>';
 $$("[data-author-action]").forEach(button=>button.addEventListener("click",async()=>{
  const id=button.dataset.authorAction,next=button.dataset.next,profile=state.authorProfiles.find(item=>item.id===id);if(!profile)return;
  const action=next==="active"?"meluluskan / mengaktifkan":next==="rejected"?"menolak":"menggantung";
  if(!confirm("Anda pasti mahu "+action+" profil "+profile.display_name+"?"))return;
  button.disabled=true;
  try{await api("/api/admin/authors/"+encodeURIComponent(id)+"/status",{method:"PUT",body:JSON.stringify({status:next})});await load();renderAuthors();toast("Status profil penulis berjaya dikemas kini.");}
  catch(error){button.disabled=false;toast(error.message)}
 }));
 $$("[data-author-payout]").forEach(button=>button.addEventListener("click",async()=>{
  const id=button.dataset.authorPayout,author=state.authorProfiles.find(item=>item.id===id);if(!author)return;
  const balance=Number(author.royalty_earned_minor||0)-Number(author.royalty_paid_minor||0);
  const amountText=window.prompt("Masukkan jumlah pindahan royalti yang TELAH dibuat (RM). Baki tersedia: "+money(balance)+".");
  if(amountText===null)return;
  const amount=Number(amountText);
  if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)>balance){toast("Jumlah bayaran tidak sah atau melebihi baki royalti.");return}
  const reference=window.prompt("Rujukan transaksi bank / DuitNow (pilihan):","");if(reference===null)return;
  if(!window.confirm("Sahkan rekod pindahan sebenar sebanyak "+money(Math.round(amount*100))+" kepada "+author.display_name+"? Rekod ini akan mengurangkan baki royalti."))return;
  button.disabled=true;
  try{await api("/api/admin/authors/"+encodeURIComponent(id)+"/payouts",{method:"POST",body:JSON.stringify({amount_minor:Math.round(amount*100),payment_method:"bank_transfer",payment_reference:reference})});await load();renderAuthors();toast("Rekod pembayaran royalti berjaya disimpan.")}
  catch(error){button.disabled=false;toast(error.message)}
 }));
}
async function openAuthors(){closeMobileNav();$("#catalog-page").hidden=true;$("#authors-page").hidden=false;$("#catalog-nav").classList.remove("active");$("#authors-nav").classList.add("active");try{await load();renderAuthors()}catch(error){toast(error.message)}}
function openCatalog(){closeMobileNav();$("#authors-page").hidden=true;$("#catalog-page").hidden=false;$("#authors-nav").classList.remove("active");$("#catalog-nav").classList.add("active")}
$("#authors-nav").addEventListener("click",openAuthors);
$("#catalog-nav").addEventListener("click",openCatalog);
$("#authors-refresh").addEventListener("click",async()=>{try{await load();renderAuthors();toast("Senarai penulis dikemas kini.")}catch(error){toast(error.message)}});
$("#author-tabs").addEventListener("click",event=>{const tab=event.target.closest("[data-author-status]");if(!tab)return;authorFilter=tab.dataset.authorStatus;renderAuthors()});
$("#author-search").addEventListener("input",renderAuthors);
function closeMobileNav(){const sidebar=$("#admin-sidebar"),toggle=$("#mobile-nav-toggle"),backdrop=$("#mobile-nav-backdrop");sidebar.classList.remove("open");backdrop.classList.remove("open");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Buka menu navigasi");document.body.classList.remove("nav-open")}
function openMobileNav(){const sidebar=$("#admin-sidebar"),toggle=$("#mobile-nav-toggle"),backdrop=$("#mobile-nav-backdrop");sidebar.classList.add("open");backdrop.classList.add("open");toggle.setAttribute("aria-expanded","true");toggle.setAttribute("aria-label","Tutup menu navigasi");document.body.classList.add("nav-open")}
$("#mobile-nav-toggle").addEventListener("click",()=>$("#admin-sidebar").classList.contains("open")?closeMobileNav():openMobileNav());
$("#mobile-nav-backdrop").addEventListener("click",closeMobileNav);
document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMobileNav()});
$("#admin-sidebar").querySelectorAll(".side-link").forEach(link=>link.addEventListener("click",closeMobileNav));
function openOrders(){closeMobileNav();ordersOffset=0;$("#orders-dialog").classList.add("open");loadPaymentMode();loadOrders()}
function closeOrders(){$("#orders-dialog").classList.remove("open")}
$("#orders-nav").addEventListener("click",openOrders);
$("#close-orders").addEventListener("click",closeOrders);
$("#orders-dialog").addEventListener("click",event=>{if(event.target.id==="orders-dialog")closeOrders()});
$("#orders-refresh").addEventListener("click",()=>{ordersOffset=0;loadOrders()});
$("#payment-mode-save").addEventListener("click",savePaymentMode);
$("#gateway-diagnostic").addEventListener("click",async event=>{const button=event.currentTarget;button.disabled=true;button.textContent="Menyemak…";try{const result=await api("/api/admin/payments/gateway-check");const label=result.category==="active"?"Kategori aktif":result.category==="inactive"?"Kategori tidak aktif":result.category==="check_failed"?"Pemeriksaan gagal":"Kategori belum dapat disahkan";alert("Diagnostik ToyyibPay\n"+label+"\nCategory code konfigurasi: "+(result.category_code||"—")+"\nNama kategori: "+(result.category_name||"—")+"\nStatus kategori: "+(result.category_status||"—")+"\nKlasifikasi: "+(result.classification||"—")+"\nBentuk respons: "+(result.response_shape||"—")+"\nKunci respons: "+((result.response_keys||[]).join(", ")||"—")+"\nPetunjuk kod kategori: "+(result.category_code_hint||"Tiada")+(result.category_code_length?" (panjang "+result.category_code_length+" aksara)":"")+"\nButiran: "+(result.diagnostic||"—"));}catch(error){const data=error.data;if(data){const label=data.category==="active"?"Kategori aktif":data.category==="inactive"?"Kategori tidak aktif":data.category==="check_failed"?"Pemeriksaan gagal":"Kategori belum dapat disahkan";alert("Diagnostik ToyyibPay\n"+label+"\nHTTP: "+(error.status||"—")+"\nCategory code konfigurasi: "+(data.category_code||"—")+"\nNama kategori: "+(data.category_name||"—")+"\nStatus kategori: "+(data.category_status||"—")+"\nKlasifikasi: "+(data.classification||"—")+"\nBentuk respons: "+(data.response_shape||"—")+"\nKunci respons: "+((data.response_keys||[]).join(", ")||"—")+"\nPetunjuk kod kategori: "+(data.category_code_hint||"Tiada")+(data.category_code_length?" (panjang "+data.category_code_length+" aksara)":"")+"\nButiran: "+(data.diagnostic||data.error||error.message||"—"))}else{alert("Diagnostik ToyyibPay gagal: "+error.message)}}finally{button.disabled=false;button.textContent="Diagnostik ToyyibPay"}});
$("#orders-search").addEventListener("keydown",event=>{if(event.key==="Enter"){ordersOffset=0;loadOrders()}});
$("#orders-status").addEventListener("change",()=>{ordersOffset=0;loadOrders()});
$("#orders-prev").addEventListener("click",()=>{ordersOffset=Math.max(0,ordersOffset-50);loadOrders()});
$("#orders-next").addEventListener("click",()=>{ordersOffset+=50;loadOrders()});

let sourceBookId=null;
const sourceTypes={law:"Undang-undang",government:"Kerajaan",court:"Mahkamah",academic:"Akademik",news:"Berita",book:"Buku",official_document:"Dokumen rasmi",other:"Lain-lain"};
async function openSources(bookId){
 sourceBookId=bookId;const book=state.books.find(item=>item.id===bookId);
 $("#sources-book-title").textContent=book?book.title:"";$("#source-form").reset();
 $("#sources-dialog").classList.add("open");await loadSources();
}
async function loadSources(){
 const list=$("#source-list");list.innerHTML='<div class="source-empty">Memuatkan sumber…</div>';
 try{
  const data=await api("/api/admin/books/"+sourceBookId+"/sources");const sources=data.sources||[];
  if(!sources.length){list.innerHTML='<div class="source-empty">Belum ada sumber. Tambah rujukan untuk memulakan semakan.</div>';return}
  list.innerHTML=sources.map(source=>'<article class="source-item"><b>'+escapeHtml(source.title)+'</b><small>'+escapeHtml(sourceTypes[source.source_type]||source.source_type)+' · '+escapeHtml(source.publisher||"Penerbit tidak dinyatakan")+(source.published_date?' · '+escapeHtml(source.published_date):'')+'</small><small><a href="'+escapeHtml(source.source_url)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(source.source_url)+'</a></small><span class="source-status '+escapeHtml(source.verification_status)+'">'+escapeHtml(source.verification_status)+'</span>'+(source.verification_notes?'<small>Nota: '+escapeHtml(source.verification_notes)+'</small>':'')+'<div class="source-actions">'+(source.verification_status==='pending'?'<button class="mini primary" data-verify="'+escapeHtml(source.id)+'" data-state="verified">Sahkan sumber</button><button class="mini" data-verify="'+escapeHtml(source.id)+'" data-state="rejected">Tolak sumber</button>':'<button class="mini" data-verify="'+escapeHtml(source.id)+'" data-state="pending">Set semula Pending</button>')+'</div></article>').join('');
  $$("[data-verify]").forEach(button=>button.addEventListener("click",()=>verifySource(button.dataset.verify,button.dataset.state)));
 }catch(error){list.innerHTML='<div class="source-empty">'+escapeHtml(error.message)+'</div>'}
}
async function verifySource(sourceId,status){
 const notes=prompt(status==="verified"?"Nota pengesahan (nyatakan apa yang telah diperiksa):":"Sebab sumber ditolak:","");
 if(notes===null)return;
 if(status==="verified"&&!notes.trim()){toast("Nyatakan asas pengesahan sebelum menandakan sumber sebagai verified.");return}
 try{await api("/api/admin/books/"+sourceBookId+"/sources/"+sourceId,{method:"PUT",body:JSON.stringify({verification_status:status,verification_notes:notes})});await loadSources();toast("Status sumber dikemas kini.")}catch(error){toast(error.message)}
}
$("#source-form").addEventListener("submit",async event=>{
 event.preventDefault();
 const payload={source_type:$("#source-type").value,title:$("#source-title").value.trim(),publisher:$("#source-publisher").value.trim(),source_url:$("#source-url").value.trim(),published_date:$("#source-date").value.trim()||null,verification_notes:$("#source-notes").value.trim()};
 try{await api("/api/admin/books/"+sourceBookId+"/sources",{method:"POST",body:JSON.stringify(payload)});$("#source-form").reset();await loadSources();toast("Sumber berjaya direkodkan.")}catch(error){toast(error.message)}
});
function closeSources(){$("#sources-dialog").classList.remove("open");sourceBookId=null}
$("#close-sources").addEventListener("click",closeSources);
$("#sources-dialog").addEventListener("click",event=>{if(event.target.id==="sources-dialog")closeSources()});

function showEbookQc(version){
 const panel=$("#ebook-qc");if(!panel||!version)return;
 let report={};try{report=JSON.parse(version.qc_report_json||"{}")}catch{}
 const cls=version.qc_status==="passed"?"qc-pass":version.qc_status==="review"?"qc-review":"qc-fail";
 const checks=(report.checks||[]).map(item=>'<div class="qc-check"><b class="'+(item.status==="passed"?"qc-pass":"qc-fail")+'">'+(item.status==="passed"?"LULUS":"GAGAL")+'</b>'+escapeHtml(item.message)+'</div>').join("");
 const warnings=(report.warnings||[]).map(item=>'<p class="qc-review">Perhatian: '+escapeHtml(item)+'</p>').join("");
 panel.innerHTML='<b>Quality Control · Versi '+escapeHtml(version.version_number)+'</b><p class="'+cls+'">Status: '+escapeHtml(version.qc_status||"not_checked")+'</p><p>Halaman dikesan: '+Number(version.page_count||0)+'</p><p>Tajuk PDF: '+escapeHtml(report.metadata?.title||"Tiada")+'</p><p>Penulis PDF: '+escapeHtml(report.metadata?.author||"Tiada")+'</p><div class="qc-checks">'+checks+'</div>'+warnings+'<p>Nota: pemeriksaan automatik bukan pengesahan kandungan, hak cipta atau keselamatan mutlak PDF.</p>';
}
async function loadEbookVersions(bookId){
 const list=$("#ebook-versions");if(!list)return;list.textContent="Memuatkan versi…";
 try{const data=await api("/api/admin/books/"+bookId+"/versions");const versions=data.versions||[];
 if(!versions.length){list.textContent="Belum ada sejarah versi.";return}
 list.innerHTML=versions.map(version=>'<div class="version-row"><div><b>Versi '+escapeHtml(version.version_number)+'</b><small>'+escapeHtml(new Date(version.uploaded_at).toLocaleString("ms-MY"))+' · '+(Number(version.file_size)/1024/1024).toFixed(2)+' MB · '+escapeHtml(version.uploaded_by||"")+' · '+Number(version.page_count||0)+' halaman</small><small class="'+(version.qc_status==="passed"?"qc-pass":version.qc_status==="review"?"qc-review":"qc-fail")+'">QC: '+escapeHtml(version.qc_status||"not_checked")+'</small></div><div>'+(Number(version.is_active)===1?'<span class="status approved">Aktif</span>':'<button class="mini" data-restore-version="'+escapeHtml(version.id)+'">Pulihkan</button>')+'<button class="mini" data-view-qc="'+escapeHtml(version.id)+'">Laporan QC</button></div></div>').join("");
 $$("[data-restore-version]").forEach(button=>button.addEventListener("click",()=>restoreEbookVersion(bookId,button.dataset.restoreVersion)));
 $$("[data-view-qc]").forEach(button=>button.addEventListener("click",()=>showEbookQc(versions.find(item=>item.id===button.dataset.viewQc))));
 }catch(error){list.textContent=error.message}
}
async function restoreEbookVersion(bookId,versionId){
 if(!confirm("Pulihkan versi ini sebagai manuskrip aktif? Versi semasa akan kekal dalam sejarah."))return;
 try{await api("/api/admin/books/"+bookId+"/versions/"+versionId+"/restore",{method:"POST",body:"{}"});await load();const book=state.books.find(item=>item.id===bookId);$("#ebook-status").textContent=book?.private_ebook_key?"Versi aktif dipulihkan":"Belum dimuat naik";await loadEbookVersions(bookId);toast("Versi manuskrip berjaya dipulihkan.")}
 catch(error){toast(error.message)}
}
function fillCategories(selected){$("#category").innerHTML=state.categories.map(c=>'<option value="'+escapeHtml(c.slug)+'">'+escapeHtml(c.name)+'</option>').join("");if(selected)$("#category").value=selected}
function openEditor(id){
state.editing=id||null;const book=state.books.find(item=>item.id===id);
$("#book-form").reset();fillCategories(book&&book.category_slug);$("#author-profile").innerHTML='<option value="">ILMU365 / belum ditugaskan</option>'+state.authorProfiles.filter(author=>author.status==="active").map(author=>'<option value="'+escapeHtml(author.id)+'">'+escapeHtml(author.display_name)+' · '+escapeHtml(author.email)+'</option>').join("");$("#author-profile").value=book?.author_profile_id||"";
$("#form-title").textContent=book?"Kemaskini buku":"Tambah buku";
$("#title").value=book?.title||"";$("#author").value=book?.author||"";$("#price").value=book?.price_set===0?"":book?.price_minor!=null?(Number(book.price_minor)/100).toFixed(2):"";$("#royalty-rate").value=Number.isInteger(book?.royalty_rate_bps)?(Number(book.royalty_rate_bps)/100).toFixed(2):"70";
$("#description").value=book?.description||"";$("#notes").value=book?.editorial_notes||"";
$("#ebook-panel").hidden=false;$("#ebook-file").value="";$("#cover-file").value="";const coverPreview=$("#cover-preview");coverPreview.hidden=!(book?.cover_path&&String(book.cover_path).startsWith("covers/"));if(!coverPreview.hidden)coverPreview.src="/api/books/"+book.id+"/cover?v="+encodeURIComponent(book.updated_at||"");$("#ebook-status").textContent=book?.private_ebook_key?"Fail peribadi tersedia · "+new Date(book.ebook_uploaded_at).toLocaleString("ms-MY"):"Belum dimuat naik";if(book)loadEbookVersions(book.id);
$("#rights").checked=Number(book?.rights_confirmed)===1;$("#editorial").checked=Number(book?.editorial_approved)===1;$("#featured").checked=Number(book?.is_featured)===1;
$("#editor").classList.add("open");$("#title").focus();
}
function closeEditor(){$("#editor").classList.remove("open");state.editing=null}
async function save(status){
const payload={title:$("#title").value.trim(),author:$("#author").value.trim(),category_slug:$("#category").value,price_minor:$("#price").value.trim()===""?null:Math.round(Number($("#price").value)*100),royalty_rate_bps:$("#royalty-rate").value.trim()===""?7000:Math.round(Number($("#royalty-rate").value)*100),description:$("#description").value,editorial_notes:$("#notes").value,rights_confirmed:$("#rights").checked,editorial_approved:$("#editorial").checked,is_featured:$("#featured").checked};
if(status)payload.status=status;
if(!payload.title||!payload.author||!payload.category_slug)throw new Error("Lengkapkan tajuk, penulis dan kategori.");
if(payload.price_minor!==null&&(!Number.isSafeInteger(payload.price_minor)||payload.price_minor<0))throw new Error("Harga tidak sah.");
const coverFile=$("#cover-file").files[0];const pdfFile=$("#ebook-file").files[0];
if(coverFile&&coverFile.size>8*1024*1024)throw new Error("Imej cover melebihi had 8 MB.");
if(coverFile&&!["image/jpeg","image/png","image/webp"].includes(coverFile.type))throw new Error("Cover mesti dalam format JPEG, PNG atau WebP.");
if(pdfFile&&(pdfFile.size>25*1024*1024||(pdfFile.type!=="application/pdf"&&!pdfFile.name.toLowerCase().endsWith(".pdf"))))throw new Error("Fail manuskrip mesti PDF dan tidak melebihi 25 MB.");
let bookId=state.editing;
if(state.editing)await api("/api/admin/books/"+state.editing,{method:"PUT",body:JSON.stringify(payload)});
else{const created=await api("/api/admin/books",{method:"POST",body:JSON.stringify(payload)});bookId=created.id;state.editing=bookId;}
await api("/api/admin/books/"+bookId+"/author",{method:"PUT",body:JSON.stringify({author_profile_id:$("#author-profile").value||null})});if(coverFile)await api("/api/admin/books/"+bookId+"/cover",{method:"PUT",body:coverFile,headers:{"content-type":coverFile.type}});
if(pdfFile)await api("/api/admin/books/"+bookId+"/ebook",{method:"PUT",body:pdfFile,headers:{"content-type":"application/pdf"}});
closeEditor();await load();toast("Rekod buku dan aset yang dipilih berjaya disimpan.");
}
async function godModeTransition(id){
const book=state.books.find(item=>item.id===id);if(!book)return;
if(!window.confirm("GOD MODE — kelulusan muktamad. Terbitkan "+book.title+" sekarang? Tindakan ini meluluskan penerbitan dan direkodkan dalam audit log."))return;
try{await api("/api/admin/books/"+id,{method:"PUT",body:JSON.stringify({status:"published",god_mode_override:true,override_reason:"Kelulusan muktamad oleh Super Admin melalui God Mode."})});await load();toast("God Mode berjaya: buku diterbitkan.")}catch(error){toast(error.message)}
}
async function transition(id,next){
const book=state.books.find(item=>item.id===id);if(!book)return;
let payload={status:next};
if(next==="approved"||next==="published"){
if(Number(book.rights_confirmed)!==1||Number(book.editorial_approved)!==1){openEditor(id);toast("Sahkan hak cipta dan semakan editorial sebelum kelulusan.");return}
}
if(next==="published"&&Number(book.price_set)!==1){openEditor(id);toast("Tetapkan harga buku atau RM0 untuk buku percuma sebelum diterbitkan.");return}
try{await api("/api/admin/books/"+id,{method:"PUT",body:JSON.stringify(payload)});await load();toast("Status buku dikemas kini: "+statusNames[next])}catch(error){toast(error.message)}
}
async function init(){
try{
const me=await api("/api/health");if(me.status!=="ok")throw new Error("API tidak tersedia.");
await load();fillCategories();
}catch(error){$("#book-rows").innerHTML='<tr><td colspan="6" class="empty"><b>Sistem belum bersedia</b>'+escapeHtml(error.message)+'</td></tr>';toast(error.message)}
}
$("#new-book").addEventListener("click",()=>openEditor(null));
$("#readiness-refresh").addEventListener("click",loadReadiness);
$("#cover-file").addEventListener("change",event=>{const file=event.target.files[0],preview=$("#cover-preview");if(!file){preview.hidden=true;return}if(!["image/jpeg","image/png","image/webp"].includes(file.type)){toast("Cover mesti JPEG, PNG atau WebP.");event.target.value="";preview.hidden=true;return}if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);const objectUrl=URL.createObjectURL(file);preview.dataset.objectUrl=objectUrl;preview.src=objectUrl;preview.hidden=false;});
$("#upload-ebook").addEventListener("click",async()=>{
const file=$("#ebook-file").files[0];if(!state.editing){toast("Simpan rekod buku dahulu.");return}if(!file){toast("Pilih fail PDF dahulu.");return}if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf")){toast("Hanya fail PDF dibenarkan.");return}if(file.size>25*1024*1024){toast("Fail melebihi had 25 MB.");return}
try{const book=state.books.find(item=>item.id===state.editing);const uploadPath=book?.status==="published"?"/versions":"/ebook";await api("/api/admin/books/"+state.editing+uploadPath,{method:"PUT",body:file,headers:{"content-type":"application/pdf"}});await load();openEditor(state.editing);toast("Manuskrip disimpan sebagai versi baharu dalam storan peribadi.")}catch(error){toast(error.message)}
});
$("#close-editor").addEventListener("click",closeEditor);$("#cancel-editor").addEventListener("click",closeEditor);
$("#save-draft").addEventListener("click",()=>$("#book-form").requestSubmit());
$("#book-form").addEventListener("submit",async event=>{event.preventDefault();try{await save(null)}catch(error){toast(error.message)}});
$("#tabs").addEventListener("click",event=>{const tab=event.target.closest("[data-status]");if(!tab)return;state.filter=tab.dataset.status;render()});
$("#search").addEventListener("input",event=>{state.query=event.target.value.trim().toLowerCase();render()});
$("#review-nav").addEventListener("click",()=>{state.filter="review";render()});

$("#editor").addEventListener("click",event=>{if(event.target.id==="editor")closeEditor()});
startAuth().then(ok=>{if(ok)init()}).catch(()=>showAuth(false));
})();
</script>
</body></html>`;