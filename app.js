const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const money=value=>new Intl.NumberFormat('ms-MY',{style:'currency',currency:'MYR'}).format(Number(value)||0);
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const state={books:[],categories:[],filter:'all',category:null,query:'',cart:[],expandedCategories:false};
const categoryIcons=['✦','☾','۞','❖','§','◈','⌘','❧','✧','⚖','⚑','↗','◎','⌂','◉','◌','✚','◇','✎','⌬','✺','♙','❝','☼','∞','♧','✈','♨','⚒','♡'];
const storageKey='ilmu365-cart';
const apiBase=()=>String(window.ILMU365_CONFIG?.apiBase||'').replace(/\/$/,'');
async function customerRequest(path,options={}){const headers={...(options.headers||{})};const response=await fetch(apiBase()+path,{...options,credentials:'same-origin',headers});const data=options.raw?response:await response.json().catch(()=>({error:'Respons pelayan tidak sah.'}));if(!response.ok)throw new Error(data.error||'Permintaan gagal.');return data;}
function updateCustomerNavigation(isAuthenticated){
  const label=isAuthenticated?'My Library':'Log masuk / Daftar akaun';
  const mobileLink=$('.mobile-account-link');
  const accountButton=$('.account-open');
  if(mobileLink){mobileLink.textContent=label;mobileLink.setAttribute('aria-label',isAuthenticated?'Buka My Library akaun ILMU 365':'Log masuk atau daftar akaun ILMU 365');}
  if(accountButton){accountButton.textContent=isAuthenticated?'My Library':'Akaun';accountButton.setAttribute('aria-label',isAuthenticated?'Buka My Library':'Log masuk atau daftar akaun');}
}
async function syncCustomerNavigation(){
  try{await customerRequest('/api/customer/auth/me');updateCustomerNavigation(true);return true;}
  catch{updateCustomerNavigation(false);return false;}
}
function showAccountError(message){$('#account-error').textContent=message||'';}
async function loadSocialAuthProviders(){try{const response=await fetch(apiBase()+'/api/customer/auth/providers',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw new Error('providers unavailable');const providers=await response.json();$('#google-auth-button').hidden=!providers.google;$('#facebook-auth-button').hidden=!providers.facebook;$('#social-auth-actions').hidden=!(providers.google||providers.facebook);}catch{$('#social-auth-actions').hidden=true;}}
function continueToRequestedPage(){const params=new URLSearchParams(location.search);const target=params.get('returnTo');if(target==='/author'){location.assign('/author');return true;}return false;}
function showAccountMode(mode){const forms={login:'#customer-login-form',register:'#customer-register-form',verify:'#customer-verification-form',forgot:'#customer-forgot-form',reset:'#customer-reset-form'};for(const [key,selector] of Object.entries(forms))$(selector).hidden=key!==mode;$('#customer-forgot-open').hidden=mode!=='login';$('#social-auth-actions').hidden=!['login','register'].includes(mode);const toggle=$('#account-mode-toggle');if(toggle){toggle.hidden=!['login','register'].includes(mode);toggle.textContent=mode==='login'?'Belum ada akaun? Daftar akaun':'Sudah ada akaun? Log masuk';}showAccountError('');}
let pendingPasswordResetToken='';
let activePdfDocument=null;
let activePdfPage=1;
let activePdfRenderTask=null;
let activePdfLibraryPromise=null;
async function fetchCustomerPdf(bookId){const response=await customerRequest('/api/customer/books/'+encodeURIComponent(bookId)+'/pdf',{raw:true});if(!response.headers.get('content-type')?.includes('application/pdf'))throw new Error('Fail bacaan tidak sah.');return response.blob();}
async function loadPdfLibrary(){
  if(!activePdfLibraryPromise)activePdfLibraryPromise=import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs').then(pdfjs=>{
    pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
    return pdfjs;
  }).catch(error=>{activePdfLibraryPromise=null;throw new Error('Enjin pembaca PDF tidak dapat dimuatkan. Semak sambungan internet dan cuba lagi.');});
  return activePdfLibraryPromise;
}
function releaseReaderDocument(){
  if(activePdfRenderTask){activePdfRenderTask.cancel();activePdfRenderTask=null;}
  if(activePdfDocument){activePdfDocument.destroy();activePdfDocument=null;}
  const canvas=$('#reader-canvas');if(canvas){const context=canvas.getContext('2d');context?.clearRect(0,0,canvas.width,canvas.height);canvas.width=0;canvas.height=0;}
  $('#reader-page').value='1';$('#reader-page-count').textContent=' / —';$('#reader-prev').disabled=true;$('#reader-next').disabled=true;
}
async function renderReaderPage(pageNumber=activePdfPage){
  if(!activePdfDocument)return;
  const target=Math.min(activePdfDocument.numPages,Math.max(1,Number(pageNumber)||1));
  if(activePdfRenderTask){activePdfRenderTask.cancel();activePdfRenderTask=null;}
  activePdfPage=target;
  const page=await activePdfDocument.getPage(activePdfPage);
  const canvas=$('#reader-canvas'),host=$('#reader-page-host'),context=canvas.getContext('2d');
  const baseViewport=page.getViewport({scale:1});
  const availableWidth=Math.max(280,host.clientWidth-28);
  const scale=Math.min(2.2,Math.max(.5,availableWidth/baseViewport.width));
  const viewport=page.getViewport({scale});
  const outputScale=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.floor(viewport.width*outputScale);canvas.height=Math.floor(viewport.height*outputScale);
  canvas.style.width=Math.floor(viewport.width)+'px';canvas.style.height=Math.floor(viewport.height)+'px';
  $('#reader-page').value=String(activePdfPage);$('#reader-page-count').textContent=' / '+activePdfDocument.numPages;
  $('#reader-prev').disabled=activePdfPage<=1;$('#reader-next').disabled=activePdfPage>=activePdfDocument.numPages;
  const renderTask=page.render({canvasContext:context,viewport,transform:outputScale!==1?[outputScale,0,0,outputScale,0,0]:null});
  activePdfRenderTask=renderTask;
  try{await renderTask.promise;}catch(error){if(error?.name!=='RenderingCancelledException')throw error;}finally{if(activePdfRenderTask===renderTask)activePdfRenderTask=null;}
}
async function openCustomerReader(bookId,title,button){
  button.disabled=true;const previous=button.textContent;button.textContent='Membuka buku…';
  try{
    const [blob,pdfjs]=await Promise.all([fetchCustomerPdf(bookId),loadPdfLibrary()]);
    releaseReaderDocument();
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const loadingTask=pdfjs.getDocument({data:bytes,isEvalSupported:false});
    activePdfDocument=await loadingTask.promise;
    activePdfPage=1;$('#reader-title').textContent=title;$('#reader-dialog').showModal();
    await renderReaderPage(1);
  }catch(error){releaseReaderDocument();showToast(error.message||'Buku tidak dapat dibuka.')}
  finally{button.disabled=false;button.textContent=previous;}
}
async function downloadCustomerPdf(bookId,button){button.disabled=true;const previous=button.textContent;button.textContent='Menyediakan PDF…';try{const blob=await fetchCustomerPdf(bookId);const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='ILMU365-'+bookId+'.pdf';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(error){showToast(error.message)}finally{button.disabled=false;button.textContent=previous;}}
async function loadCustomerLibrary(){
  const data=await customerRequest('/api/customer/library');
  const list=$('#customer-library-list');
  if(!data.books?.length){
    list.innerHTML='<p class="library-empty">Belum ada buku yang dibeli. Buku yang berjaya dibayar akan muncul di sini.</p>';
    return;
  }
  list.innerHTML=data.books.map(book=>{
    const coverUrl=apiBase()+'/api/books/'+encodeURIComponent(book.id)+'/cover?size=thumbnail';
    return '<article class="library-book"><div class="library-book-cover"><img src="'+safe(coverUrl)+'" alt="Kulit buku '+safe(book.title)+'" loading="lazy" decoding="async"><span class="library-cover-fallback" aria-hidden="true">ILMU<br>365</span></div><div class="library-book-content"><b>'+safe(book.title)+'</b><small>'+safe(book.author||'')+'</small><div class="library-book-actions"><button class="button button-dark" type="button" data-library-read="'+safe(book.id)+'">Baca buku</button><button class="button button-outline" type="button" data-library-download="'+safe(book.id)+'">Muat turun PDF</button></div></div></article>';
  }).join('');
  $$('.library-book-cover img',list).forEach(image=>image.addEventListener('error',()=>image.closest('.library-book-cover').classList.add('cover-unavailable'),{once:true}));
  $$('[data-library-read]').forEach(button=>button.addEventListener('click',()=>{
    const book=data.books.find(item=>item.id===button.dataset.libraryRead);
    openCustomerReader(button.dataset.libraryRead,book?.title||'ILMU 365',button);
  }));
  $$('[data-library-download]').forEach(button=>button.addEventListener('click',()=>downloadCustomerPdf(button.dataset.libraryDownload,button)));
}
async function loadAuthorEntry(){
  const entry=$('[data-author-entry]');
  if(!entry)return;
  entry.innerHTML='<p class="author-entry-loading">Memuatkan status permohonan penulis…</p>';
  try{
    const data=await customerRequest('/api/author/profile');
    const profile=data.profile;
    if(!profile){
      entry.innerHTML='<h5>Ingin berkongsi karya anda?</h5><p>Mohon menjadi penulis ILMU 365. Permohonan anda akan disemak oleh pasukan editorial sebelum akses penulis diberikan.</p><a class="button button-outline" href="/author">Mohon Menjadi Penulis <span aria-hidden="true">→</span></a>';
      return;
    }
    const status=String(profile.status||'').toLowerCase();
    const views={
      pending:{title:'Permohonan sedang disemak',description:'Permohonan anda sedang menunggu kelulusan pihak ILMU 365. Status akan dikemas kini di sini.',action:'Lihat Status Permohonan'},
      active:{title:'Permohonan penulis diluluskan',description:'Anda kini boleh mengurus profil dan karya melalui Dashboard Penulis.',action:'Buka Dashboard Penulis'},
      rejected:{title:'Permohonan tidak diluluskan',description:'Permohonan anda tidak diluluskan. Buka dashboard untuk melihat status permohonan.',action:'Lihat Maklumat Permohonan'},
      suspended:{title:'Akses penulis digantung',description:'Akses kepada fungsi penulis tidak tersedia buat masa ini. Buka dashboard untuk melihat status akaun.',action:'Lihat Status Akaun'}
    };
    const view=views[status]||{title:'Status akaun penulis',description:'Semak status akaun penulis anda melalui dashboard.',action:'Buka Dashboard Penulis'};
    entry.innerHTML='<h5>'+safe(view.title)+'</h5><p>'+safe(view.description)+'</p><a class="button button-outline" href="/author">'+safe(view.action)+' <span aria-hidden="true">→</span></a>';
  }catch(error){
    entry.innerHTML='<p class="author-entry-error">Status permohonan penulis tidak dapat dimuatkan.</p><button class="button button-outline" type="button" data-author-retry>Cuba Lagi</button>';
    $('[data-author-retry]',entry)?.addEventListener('click',loadAuthorEntry,{once:true});
  }
}
async function renderCustomerAccount(){showAccountError('');try{const me=await customerRequest('/api/customer/auth/me');updateCustomerNavigation(true);$('#account-auth-panel').hidden=true;$('#customer-library-panel').hidden=false;$('#customer-greeting').textContent='Hai, '+me.user.name+' ('+me.user.email+')';await Promise.all([loadCustomerLibrary(),loadAuthorEntry()]);}catch(error){updateCustomerNavigation(false);$('#account-auth-panel').hidden=false;$('#customer-library-panel').hidden=true;showAccountMode(new URLSearchParams(location.search).get('mode')==='register'?'register':'login');showAccountError('Sila log masuk atau daftar akaun ILMU 365 untuk meneruskan.');}}

try{const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');state.cart=Array.isArray(saved)?saved.filter(item=>item&&typeof item.id==='string').map(item=>({id:item.id,qty:1})):[]}catch{state.cart=[]}

function renderHeroBooks(){
  const stack=$('#hero-book-stack');
  if(!stack)return;
  const latest=[...state.books]
    .filter(book=>book.published_at)
    .sort((left,right)=>String(right.published_at).localeCompare(String(left.published_at))||String(right.updated_at||'').localeCompare(String(left.updated_at||'')))
    .slice(0,3);
  if(!latest.length){
    stack.innerHTML='<p class="hero-books-empty">Buku terbaharu akan dipaparkan di sini.</p>';
    return;
  }
  const positions=['hero-book-front','hero-book-mid','hero-book-back'];
  stack.innerHTML=latest.map((book,index)=>{
    const image=(book.cover_thumbnail_image||book.cover_image)
      ? '<img src="'+safe(book.cover_thumbnail_image||book.cover_image)+'" alt="Kulit buku '+safe(book.title)+'" loading="eager" decoding="async">'
      : '<span class="hero-book-missing">Kulit buku belum dimuat naik</span>';
    return '<button class="hero-real-book '+positions[index]+'" type="button" data-hero-book="'+safe(book.id)+'" aria-label="Lihat buku '+safe(book.title)+'">'+image+'<span class="hero-book-title">'+safe(book.title)+'</span></button>';
  }).join('');
  $$('[data-hero-book]').forEach(button=>button.addEventListener('click',()=>openBook(button.dataset.heroBook)));
  $$('.hero-real-book img',stack).forEach(image=>image.addEventListener('error',()=>{
    const button=image.closest('.hero-real-book');
    image.remove();
    const missing=document.createElement('span');
    missing.className='hero-book-missing';
    missing.textContent='Kulit buku belum dapat dipaparkan';
    button.prepend(missing);
  },{once:true}));
}
function cover(book,fullSize=false){const image=fullSize?(book.cover_original_image||book.cover_image):(book.cover_thumbnail_image||book.cover_image);if(image)return '<div class="cover cover-image-only"><img class="cover-image" src="'+safe(image)+'" alt="Kulit buku '+safe(book.title)+'" loading="'+(fullSize?'eager':'lazy')+'" decoding="async"></div>';return '<div class="cover cover-'+Math.min(8,Math.max(1,Number(book.cover)||1))+'"><small>ILMU 365 · E-BOOK</small><b>'+safe(book.title)+'</b><em>ILMU BAHARU SETIAP HARI</em></div>'}
function getVisibleBooks(){
  let books=[...state.books];
  if(state.filter==='popular')books=books.filter(book=>book.is_featured===true||book.is_featured===1||book.tag==='popular');
  if(state.filter==='new')books=books.filter(book=>book.tag==='new'||book.published_at).sort((a,b)=>String(b.published_at||'').localeCompare(String(a.published_at||''))).slice(0,8);
  if(state.filter==='free')books=books.filter(book=>book.availability!=='editorial_review'&&Number(book.price)===0);
  if(state.category)books=books.filter(book=>book.category===state.category);
  const query=state.query.trim().toLocaleLowerCase('ms');
  if(query)books=books.filter(book=>[book.title,book.author,book.category,book.description].join(' ').toLocaleLowerCase('ms').includes(query));
  const sort=$('#sort-books').value;
  if(sort==='price-low')books.sort((a,b)=>Number(a.price)-Number(b.price));
  if(sort==='price-high')books.sort((a,b)=>Number(b.price)-Number(a.price));
  if(sort==='title')books.sort((a,b)=>a.title.localeCompare(b.title,'ms'));
  return books;
}
function renderBooks(){
  const books=getVisibleBooks();
  $('#book-grid').innerHTML=books.map(book=>{
    const review=book.availability==='editorial_review';
    const purchasable=book.availability==='available';
    const badge=book.badge||(review?'SEMAKAN EDITORIAL':!purchasable?'BELUM TERSEDIA':'');
    const priceLabel=Number(book.price)===0&&!review?'PERCUMA':money(book.price);
    return `<article class="book-card" data-id="${safe(book.id)}" tabindex="0" aria-label="Lihat ${safe(book.title)}">
      <div class="cover-wrap">${cover(book)}${badge?'<span class="book-badge">'+safe(badge)+'</span>':''}
        ${purchasable?'<button class="quick-add" type="button" data-add="'+safe(book.id)+'" aria-label="Tambah '+safe(book.title)+' ke troli">+</button>':''}
      </div>
      <div class="book-meta"><div class="book-category">${safe(book.category)}</div><h3 class="book-title">${safe(book.title)}</h3>
        <div class="book-author">${safe(book.author)}</div>
        <div class="book-price-row"><span class="book-price ${Number(book.price)===0&&!review?'free':''}">${priceLabel}</span><span class="book-rating">E-BOOK</span></div>
      </div>
    </article>`;
  }).join('');
  $('#empty-state').hidden=books.length>0;
  $('#book-grid').hidden=books.length===0;
  $('#result-count').textContent=books.length+' '+(books.length===1?'tajuk':'tajuk');
  $('#catalog-context').querySelector('span:nth-child(2)').textContent=state.category?'Kategori: '+state.category:state.query?'Hasil carian untuk “'+state.query+'”':'Terokai koleksi pilihan kami';
  $('#clear-filter').hidden=!(state.category||state.query||state.filter!=='all');
  $$('.book-card').forEach(card=>{
    card.addEventListener('click',event=>{if(!event.target.closest('[data-add]'))openBook(card.dataset.id)});
    card.addEventListener('keydown',event=>{if(event.target.closest('button'))return;if(event.key==='Enter'||event.key===' '){event.preventDefault();openBook(card.dataset.id)}});
  });
  $$('[data-add]').forEach(button=>button.addEventListener('click',event=>{event.stopPropagation();addToCart(button.dataset.add)}));
}
function setFilter(filter){
  state.filter=filter;state.category=null;
  $$('.tab').forEach(tab=>{const active=tab.dataset.filter===filter;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
  renderBooks();
}
function resetCatalog(){
  state.filter='all';state.category=null;state.query='';
  $('#global-search').value='';
  setFilter('all');renderBooks();
}
function categoryMarkup(category,index){
  return '<button class="category-item" type="button" data-category="'+safe(category)+'"><span class="category-icon">'+categoryIcons[index%categoryIcons.length]+'</span><b>'+safe(category)+'</b><small>Teroka bacaan <span aria-hidden="true">→</span></small></button>';
}
function bindCategoryButtons(){
  $$('[data-category]').forEach(button=>button.addEventListener('click',()=>{
    state.category=button.dataset.category;state.filter='all';state.query='';
    $('#global-search').value='';
    $$('.tab').forEach(tab=>{const active=tab.dataset.filter==='all';tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
    renderBooks();$('#catalog').scrollIntoView({behavior:'smooth'});
  }));
}
function renderCategories(){
  const grid=$('#category-grid');
  const visible=state.expandedCategories?state.categories:state.categories.slice(0,10);
  grid.innerHTML=visible.map(categoryMarkup).join('');
  const toggle=$('#show-categories');
  toggle.hidden=state.categories.length<=10;
  toggle.setAttribute('aria-expanded',String(state.expandedCategories));
  toggle.innerHTML=state.expandedCategories?'Tutup senarai <span>↑</span>':'Lihat semua kategori <span>↓</span>';
  bindCategoryButtons();
}
function formatBookDescription(value){
  const source=String(value??'').replace(/\r\n?/g,'\n').trim();
  if(!source)return '<p class="book-description-empty">Maklumat buku akan dikemas kini.</p>';
  const lines=source.split('\n').map(line=>line.trim()).filter(Boolean);
  const headingPattern=/^(kandungan|isi kandungan|senarai kandungan|sinopsis|pengenalan|pendahuluan|kesimpulan|penutup|bab\s+\d+|chapter\s+\d+)\b/i;
  const tocTitle=/^(kandungan|isi kandungan|senarai kandungan|contents)\b/i;
  const pageToken=/\b(\d{1,3}(?:\s*[–—-]\s*\d{1,3})?)\b/g;
  const blocks=[];
  const renderToc=(text)=>{
    const normalized=text.replace(/\s+/g,' ').trim();
    const heading=normalized.match(tocTitle);
    if(!heading)return false;
    let rest=normalized.slice(heading[0].length).trim();
    blocks.push('<h4 class="book-description-heading">KANDUNGAN</h4>');
    const first=rest.match(/^(\d{1,3})\s+(.+)$/);
    if(first){blocks.push('<div class="book-toc-row"><span>Pengenalan</span><span class="book-toc-page">'+safe(first[1])+'</span></div>');rest=first[2];}
    const matches=[...rest.matchAll(pageToken)];
    if(!matches.length){if(rest)blocks.push('<p>'+safe(rest)+'</p>');return true;}
    let cursor=0;
    for(const match of matches){
      const title=rest.slice(cursor,match.index).trim().replace(/[·•|]+$/,'').trim();
      if(title){blocks.push('<div class="book-toc-row"><span>'+safe(title)+'</span><span class="book-toc-page">'+safe(match[1].replace(/\s+/g,''))+'</span></div>');}
      cursor=match.index+match[0].length;
    }
    const trailing=rest.slice(cursor).trim();
    if(trailing)blocks.push('<p>'+safe(trailing)+'</p>');
    return true;
  };
  let paragraph=[];
  let inToc=false;
  const flush=()=>{if(paragraph.length){const text=paragraph.join(' ');if(!renderToc(text))blocks.push('<p>'+safe(text)+'</p>');paragraph=[];}};
  for(const line of lines){
    if(tocTitle.test(line)){flush();inToc=true;renderToc(line);continue;}
    if(inToc&&/^\d{1,3}(?:\s*[–—-]\s*\d{1,3})?\s+/.test(line)){
      const match=line.match(/^(\d{1,3}(?:\s*[–—-]\s*\d{1,3})?)\s+(.+)$/);
      if(match)blocks.push('<div class="book-toc-row"><span>'+safe(match[2])+'</span><span class="book-toc-page">'+safe(match[1].replace(/\s+/g,''))+'</span></div>');
      continue;
    }
    if(headingPattern.test(line)&&line.length<=90){flush();blocks.push('<h4 class="book-description-heading">'+safe(line)+'</h4>');inToc=false;continue;}
    paragraph.push(line);
  }
  flush();
  return '<div class="book-description">'+blocks.join('')+'</div>';
}
function openBook(id){
  const book=state.books.find(item=>item.id===id);if(!book)return;
  $('#book-dialog-content').innerHTML='<div class="dialog-book"><div class="dialog-cover">'+cover(book,true)+'</div><div class="dialog-details"><div class="eyebrow">'+safe(book.category)+'</div><h3 id="dialog-book-title">'+safe(book.title)+'</h3><small>Oleh '+safe(book.author)+'</small>'+formatBookDescription(book.description)+'<div class="price">'+(Number(book.price)===0&&book.availability!=='editorial_review'?'PERCUMA':money(book.price))+'</div></div></div>';
  const purchaseAction=book.availability==='available'?'<button class="button button-dark" type="button" data-dialog-add="'+safe(book.id)+'">Tambah ke troli <span>→</span></button>':book.availability==='editorial_review'?'<p class="editorial-notice" role="status">Buku ini belum dibuka untuk jualan. Semakan editorial masih berjalan.</p>':'<p class="editorial-notice" role="status">Buku ini belum tersedia untuk pembelian. Fail e-buku peribadi atau proses penerbitan belum lengkap.</p>';
  $('#book-dialog-action').innerHTML='<div class="book-dialog-actions">'+purchaseAction+'<div class="book-share-actions"><button class="button button-outline" type="button" data-share-book="'+safe(book.id)+'">Kongsi buku</button><button class="button button-outline" type="button" data-copy-book="'+safe(book.id)+'">Salin pautan</button></div></div>';
  $('#book-dialog').showModal();$('#book-dialog-content').scrollTop=0;
  const addButton=$('[data-dialog-add]');if(addButton)addButton.onclick=()=>{addToCart(book.id);$('#book-dialog').close()};
  $('[data-share-book]').onclick=()=>shareBook(book);
  $('[data-copy-book]').onclick=()=>copyBookLink(book);
}
function bookShareUrl(book){return book.share_url||new URL('/b/'+encodeURIComponent(book.slug||book.id)+'?v=2',location.origin).href;}
async function copyBookLink(book){
  const link=bookShareUrl(book);
  try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(link);
    else{
      const field=document.createElement('textarea');field.value=link;field.setAttribute('readonly','');field.style.position='absolute';field.style.left='-9999px';document.body.appendChild(field);field.select();
      const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('Salinan pautan tidak disokong pada pelayar ini.');
    }
    showToast('Pautan buku berjaya disalin.');
  }catch(error){showToast(error.message||'Tidak dapat menyalin pautan buku.');}
}
async function shareBook(book){
  const url=bookShareUrl(book);
  const shareData={title:book.title,text:book.description||('Lihat buku '+book.title+' di ILMU 365.'),url};
  try{
    if(navigator.share)await navigator.share(shareData);
    else await copyBookLink(book);
  }catch(error){if(error.name!=='AbortError')showToast('Perkongsian tidak berjaya. Sila salin pautan buku.');}
}
function persistCart(){try{localStorage.setItem(storageKey,JSON.stringify(state.cart))}catch{showToast('Troli tidak dapat disimpan pada peranti ini.')}renderCart()}
function addToCart(id){
  const book=state.books.find(item=>item.id===id);if(!book||book.availability!=='available'){showToast('Buku ini belum tersedia untuk pembelian.');return;}
  const existing=state.cart.find(item=>item.id===id);
  if(existing){showToast('Buku ini sudah ada dalam troli. Setiap judul e-buku hanya satu salinan.');openCart();return;}
  state.cart.push({id,qty:1});
  persistCart();showToast('“'+book.title+'” ditambah ke troli.');openCart();
}

function removeFromCart(id){state.cart=state.cart.filter(item=>item.id!==id);persistCart()}
function renderCart(){
  state.cart=state.cart.filter(item=>state.books.some(book=>book.id===item.id&&book.availability==='available'));
  const count=state.cart.length;
  $('.cart-count').textContent=count;$('#drawer-count').textContent='('+count+')';
  $('#cart-items').innerHTML=state.cart.length?state.cart.map(item=>{
    const book=state.books.find(entry=>entry.id===item.id);
    const thumbnail=book.cover_thumbnail_image||book.cover_image;
    const thumbnailMarkup=thumbnail?'<img class="cart-mini-cover" src="'+safe(thumbnail)+'" alt="Kulit buku '+safe(book.title)+'" loading="lazy" decoding="async">':'<div class="cart-mini-cover" aria-hidden="true">365</div>';
    return '<div class="cart-row">'+thumbnailMarkup+'<div class="cart-row-info"><b>'+safe(book.title)+'</b><small>'+money(book.price)+' setiap satu</small><strong>'+money(Number(book.price))+'</strong></div><div class="cart-row-controls"><span class="qty-value">1 salinan</span><button class="remove-item" type="button" data-remove="'+safe(book.id)+'">Buang</button></div></div>';
  }).join(''):'<div class="cart-empty">Troli anda masih kosong.<br>Terokai koleksi dan temukan bacaan seterusnya.</div>';
  const total=state.cart.reduce((sum,item)=>sum+(Number(state.books.find(book=>book.id===item.id)?.price)||0),0);
  const hasFree=state.cart.some(item=>Number(state.books.find(book=>book.id===item.id)?.price)===0);const hasPaid=state.cart.some(item=>Number(state.books.find(book=>book.id===item.id)?.price)>0);$('#cart-total').textContent=money(total);$('#cart-checkout-note').textContent=hasFree&&hasPaid?'Buku percuma terus dimasukkan ke My Library. Buku berbayar diproses melalui ToyyibPay.':hasFree?'Buku percuma akan dimasukkan ke My Library tanpa pembayaran.':'Pembayaran diproses melalui ToyyibPay. E-buku berbayar dibuka selepas transaksi disahkan.';
  $$('[data-remove]').forEach(button=>button.onclick=()=>removeFromCart(button.dataset.remove));
}
function openCart(){
  $('#overlay').classList.add('open');$('#cart-drawer').classList.add('open');
  $('#cart-drawer').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';
  $('.drawer-close').focus();
}
function closeCart(){
  $('#overlay').classList.remove('open');$('#cart-drawer').classList.remove('open');
  $('#cart-drawer').setAttribute('aria-hidden','true');document.body.style.overflow='';
}
let toastTimer;
function showToast(message){
  const toast=$('#toast');toast.textContent=message;toast.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2600);
}
function openSearch(){
  $('#search-dialog').showModal();
  setTimeout(()=>$('#global-search').focus(),40);
}
function setup(){
  $$('.tab').forEach(tab=>tab.addEventListener('click',()=>setFilter(tab.dataset.filter)));
  $('#sort-books').addEventListener('change',renderBooks);
  $('#clear-filter').addEventListener('click',resetCatalog);
  $('#reset-catalog').addEventListener('click',resetCatalog);
  $('.cart-open').addEventListener('click',openCart);
  $('.drawer-close').addEventListener('click',closeCart);
  $('#overlay').addEventListener('click',closeCart);
  $('.search-open').addEventListener('click',openSearch);
  $('.account-open').addEventListener('click',()=>{ $('#account-dialog').showModal();renderCustomerAccount(); });
  void loadSocialAuthProviders();
  $('#reader-close').addEventListener('click',()=>$('#reader-dialog').close());
  $('#reader-dialog').addEventListener('close',releaseReaderDocument);
  $('#reader-prev').addEventListener('click',()=>{void renderReaderPage(activePdfPage-1).catch(error=>showToast(error.message));});
  $('#reader-next').addEventListener('click',()=>{void renderReaderPage(activePdfPage+1).catch(error=>showToast(error.message));});
  $('#reader-page').addEventListener('change',event=>{void renderReaderPage(event.target.value).catch(error=>showToast(error.message));});
$('#account-mode-toggle').addEventListener('click',()=>showAccountMode($('#customer-login-form').hidden?'login':'register'));$('#customer-forgot-open').addEventListener('click',()=>showAccountMode('forgot'));$$('[data-account-back]').forEach(button=>button.addEventListener('click',()=>showAccountMode('login')));$('#customer-login-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;showAccountError('');try{const response=await fetch(apiBase()+'/api/customer/auth/login',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({email:form.get('email'),password:form.get('password')})});const data=await response.json();if(!response.ok){if(data.verification_required){$('#customer-verification-form [name="email"]').value=form.get('email');showAccountMode('verify');showAccountError(data.error);return;}throw new Error(data.error||'Log masuk gagal.');}await renderCustomerAccount();if(continueToRequestedPage())return;}catch(error){showAccountError(error.message)}finally{button.disabled=false;}});
$('#customer-register-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;showAccountError('');try{const response=await fetch(apiBase()+'/api/customer/auth/register',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({name:form.get('name'),email:form.get('email'),password:form.get('password')})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Pendaftaran gagal.');if(data.verification_required){$('#customer-verification-form [name="email"]').value=form.get('email');showAccountMode('verify');showAccountError(data.message||'Akaun diwujudkan. Sila sahkan e-mel anda.');return;}await renderCustomerAccount();if(continueToRequestedPage())return;}catch(error){showAccountError(error.message)}finally{button.disabled=false;}});
$('#customer-verification-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;try{const response=await fetch(apiBase()+'/api/customer/auth/resend-verification',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:form.get('email')})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Permintaan gagal.');showAccountError(data.message||'Jika akaun memerlukan pengesahan, pautan akan dihantar.');}catch(error){showAccountError(error.message)}finally{button.disabled=false;}});
$('#customer-forgot-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;try{const response=await fetch(apiBase()+'/api/customer/auth/forgot-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:form.get('email')})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Permintaan gagal.');showAccountError(data.message||'Jika akaun wujud, pautan pemulihan akan dihantar.');}catch(error){showAccountError(error.message)}finally{button.disabled=false;}});
$('#customer-reset-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;try{const response=await fetch(apiBase()+'/api/customer/auth/reset-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:pendingPasswordResetToken,password:form.get('password')})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Tetapan semula gagal.');pendingPasswordResetToken='';showAccountMode('login');showAccountError(data.message||'Kata laluan berjaya dikemas kini.');}catch(error){showAccountError(error.message)}finally{button.disabled=false;}});
  $('#customer-logout').addEventListener('click',async()=>{try{await customerRequest('/api/customer/auth/logout',{method:'POST'});}catch{}await renderCustomerAccount();});

  $$('[data-close-dialog]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  $$('.dialog-close').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  $('#global-search').addEventListener('input',event=>{
    state.query=event.target.value;state.category=null;state.filter='all';
    $$('.tab').forEach(tab=>{const active=tab.dataset.filter==='all';tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
    renderBooks();
  });
  $('#global-search').addEventListener('keydown',event=>{
    if(event.key==='Enter'){event.preventDefault();$('#search-dialog').close();$('#catalog').scrollIntoView({behavior:'smooth'});}
  });
  $('#checkout-btn').addEventListener('click',async()=>{renderCart();if(!state.cart.length){showToast('Tiada buku yang tersedia untuk checkout.');return}const button=$('#checkout-btn');button.disabled=true;try{const me=await customerRequest('/api/customer/auth/me');$('#checkout-form [name="name"]').value=me.user.name||'';$('#checkout-form [name="email"]').value=me.user.email||'';$('#checkout-form [name="phone"]').value=me.user.phone||'';$('#checkout-form [name="phone"]').readOnly=Boolean(me.user.phone);const freeCart=state.cart.every(item=>Number(state.books.find(book=>book.id===item.id)?.price)===0);$('#checkout-title').innerHTML=freeCart?'Dapatkan <em>buku percuma.</em>':'Maklumat <em>pembeli.</em>';$('#checkout-form [name="phone"]').required=!freeCart;$('#checkout-phone-note').textContent=freeCart?'Buku percuma tidak memerlukan maklumat pembayaran.':'Maklumat pembeli diambil daripada profil akaun anda.';const hasFreeBooks=state.cart.some(item=>Number(state.books.find(book=>book.id===item.id)?.price)===0);$('#checkout-payment-note').textContent=freeCart?'Pesanan percuma akan disahkan terus dan buku dimasukkan ke My Library.':hasFreeBooks?'Buku percuma terus dimasukkan ke My Library. Baki buku berbayar akan dibayar melalui ToyyibPay.':'Jumlah akhir dikira oleh pelayan berdasarkan harga buku yang diterbitkan. Anda akan dibawa ke halaman ToyyibPay untuk pembayaran.';$('#checkout-submit').textContent=freeCart?'Dapatkan buku percuma →':'Teruskan ke ToyyibPay →';$('#checkout-error').textContent='';$('#checkout-dialog').showModal()}catch(error){$('#account-dialog').showModal();await renderCustomerAccount();showAccountError('Sesi tidak sah. Sila log masuk semula.')}finally{button.disabled=false}});
  $('#checkout-close').addEventListener('click',()=>$('#checkout-dialog').close());
  $('#checkout-form').addEventListener('submit',async event=>{event.preventDefault();const form=new FormData(event.currentTarget);const button=$('#checkout-submit');const freeCart=state.cart.every(item=>Number(state.books.find(book=>book.id===item.id)?.price)===0);button.disabled=true;button.textContent=freeCart?'Mengesahkan pesanan percuma…':'Menyediakan bil…';$('#checkout-error').textContent='';try{const apiBase=String(window.ILMU365_CONFIG?.apiBase||'').replace(/\/$/,'');if(!apiBase)throw new Error('Sambungan pesanan belum tersedia.');const response=await fetch(apiBase+'/api/payments/create',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({phone:form.get('phone'),book_ids:state.cart.map(item=>item.id)})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Pesanan gagal diproses.');if(data.free){state.cart=[];persistCart();$('#checkout-dialog').close();closeCart();$('#account-dialog').showModal();await renderCustomerAccount();showToast(data.message||'Buku percuma telah ditambah ke My Library.');return;}if(data.partial){state.cart=state.cart.filter(item=>Number(state.books.find(book=>book.id===item.id)?.price)>0);persistCart();$('#checkout-dialog').close();closeCart();$('#account-dialog').showModal();await renderCustomerAccount();showToast(data.message||'Buku percuma telah dimasukkan ke My Library.');return;}if(data.free_books_granted){state.cart=state.cart.filter(item=>Number(state.books.find(book=>book.id===item.id)?.price)>0);persistCart();sessionStorage.setItem('ilmu365-free-books-message',data.free_books_message||'Buku percuma telah dimasukkan ke My Library.');}window.location.assign(data.payment_url)}catch(error){$('#checkout-error').textContent=error.message;button.disabled=false;button.textContent=freeCart?'Cuba lagi →':'Cuba lagi →'}});
  $('#show-categories').addEventListener('click',()=>{state.expandedCategories=!state.expandedCategories;renderCategories()});
  const menu=$('.mobile-menu'),nav=$('.desktop-nav');
  $('.mobile-account-link').addEventListener('click',()=>{
    nav.classList.remove('open');menu.setAttribute('aria-expanded','false');
    $('#account-dialog').showModal();renderCustomerAccount();
  });
  menu.addEventListener('click',()=>{
    const expanded=menu.getAttribute('aria-expanded')==='true';
    menu.setAttribute('aria-expanded',String(!expanded));nav.classList.toggle('open',!expanded);
  });
  $$('.desktop-nav a').forEach(link=>link.addEventListener('click',()=>{
    nav.classList.remove('open');menu.setAttribute('aria-expanded','false');
    $$('.desktop-nav a').forEach(item=>item.classList.toggle('active',item===link));
  }));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('#cart-drawer').classList.contains('open'))closeCart()});
  $('#year').textContent=new Date().getFullYear();
}
async function loadCatalogue(){
  const apiBase=String(window.ILMU365_CONFIG?.apiBase||'').replace(/\/$/,'');
  if(apiBase){
    const [booksResponse,categoriesResponse]=await Promise.all([fetch(apiBase+'/api/books?limit=100'),fetch(apiBase+'/api/categories')]);
    if(!booksResponse.ok||!categoriesResponse.ok)throw new Error('API katalog tidak dapat dicapai.');
    const [bookPayload,categoryPayload]=await Promise.all([booksResponse.json(),categoriesResponse.json()]);
    if(!Array.isArray(bookPayload.books)||!Array.isArray(categoryPayload.categories))throw new Error('Struktur respons API tidak sah.');
    const liveBooks=bookPayload.books.map((book,index)=>({...book,price:Number(book.price_minor)/100,cover:(index%8)+1,cover_image:book.cover_thumbnail_url||book.cover_url||null,cover_thumbnail_image:book.cover_thumbnail_url||null,cover_original_image:book.cover_url||null,is_featured:Number(book.is_featured)===1}));
    return {
      books:liveBooks,
      categories:categoryPayload.categories.map(category=>category.name)
    };
  }
  const [booksResponse,categoriesResponse]=await Promise.all([fetch('data/books.json'),fetch('data/categories.json')]);
  if(!booksResponse.ok||!categoriesResponse.ok)throw new Error('Data katalog tidak dapat dimuatkan.');
  const [books,categories]=await Promise.all([booksResponse.json(),categoriesResponse.json()]);
  if(!Array.isArray(books)||!Array.isArray(categories))throw new Error('Struktur data katalog tidak sah.');
  return {books,categories};
}
async function init(){
  const params=new URLSearchParams(location.search);
  const verificationToken=params.get('verify_email');
  pendingPasswordResetToken=params.get('reset_password')||'';
  const socialAuthStatus=params.get('social_auth')||'';
  const socialAuthError=params.get('social_error')||'';
  const hasAccountAction=Boolean(verificationToken||pendingPasswordResetToken||socialAuthStatus);
  setup();
  // Session validation is optional UI state; never block catalogue startup on auth network latency.
  void syncCustomerNavigation();
  if(hasAccountAction){
    $('#account-dialog').showModal();
    showAccountMode(pendingPasswordResetToken?'reset':'login');
    if(socialAuthStatus==='success'){void renderCustomerAccount();}
    else if(socialAuthStatus==='error'){showAccountError(socialAuthError||'Log masuk sosial tidak berjaya. Sila cuba lagi.');}
    if(verificationToken){
      fetch(apiBase()+'/api/customer/auth/verify-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:verificationToken})})
        .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Pengesahan gagal.');showAccountError(data.message||'E-mel berjaya disahkan. Sila log masuk.');})
        .catch(error=>showAccountError(error.message));
    }
    history.replaceState({},'',location.pathname);
  }
  try{
    const catalogue=await loadCatalogue();
    state.books=catalogue.books;
    state.categories=catalogue.categories;
  }catch(error){
    console.error('[ILMU365] Katalog gagal dimuatkan:',error);
    $('#book-grid').hidden=true;
    $('#empty-state').hidden=false;
    $('#empty-state').innerHTML='<span class="empty-symbol">!</span><h3>Koleksi belum dapat dimuatkan</h3><p>Sambungan katalog tidak berjaya. Sila cuba semula.</p><button class="button button-outline" type="button" onclick="location.reload()">Muat semula</button>';
    return;
  }
  // The book catalogue is the primary content. Render it before optional homepage
  // decorations so a hero/category/cart error can never hide a successfully loaded list.
  try{renderBooks();}catch(error){console.error('[ILMU365] Senarai buku gagal dipaparkan:',error);}
  try{renderHeroBooks();}catch(error){console.error('[ILMU365] Hero buku gagal dipaparkan:',error);}
  try{renderCategories();}catch(error){console.error('[ILMU365] Kategori gagal dipaparkan:',error);}
  try{renderCart();}catch(error){console.error('[ILMU365] Troli gagal dipaparkan:',error);}
  const requestedBook=params.get('book');
  if(requestedBook){const sharedBook=state.books.find(book=>book.slug===requestedBook);if(sharedBook)openBook(sharedBook.id);else showToast('Buku daripada pautan ini tidak ditemui atau belum diterbitkan.');history.replaceState({},'',location.pathname);}
  if(!hasAccountAction&&params.get('account')==='1'){$('#account-dialog').showModal();showAccountMode(params.get('mode')==='register'?'register':'login');renderCustomerAccount();}
}
init();