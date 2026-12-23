/* Newsroom — Advertorial Custom Display Date (UI prototype).
 * Display-only metadata: NEVER rewrites the original Published/Modified Date,
 * scheduled publish fields, Tiptap content, or CMS publication records.
 * Backend/audit persistence must be integrated separately before production.
 */
(function(){
  'use strict';
  if(window.NewsroomAdvertorialDisplayDate)return;
  const selectors={
    card:'#nrPublicationStatusPreview',format:'#articleType',
    review:'#reviewPublishModal'
  };
  const $=(s,root=document)=>root.querySelector(s);
  const months={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12,
    mei:5,agu:8,okt:10,des:12};
  const pad=n=>String(n).padStart(2,'0');
  const articleId=new URLSearchParams(location.search).get('articleId')||
    new URLSearchParams(location.search).get('id')||'newsroom-prototype';
  const storageKey='newsroom:advertorial-display-date:v1:'+articleId;
  const defaultState=()=>({enabled:false,date:'',time:'',reason:'',history:[]});
  function safeRead(){
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
      if(saved && typeof saved==='object' && !Array.isArray(saved)){
        return {
          enabled:saved.enabled===true,date:typeof saved.date==='string'?saved.date:'',
          time:typeof saved.time==='string'?saved.time:'',
          reason:typeof saved.reason==='string'?saved.reason:'',
          history:Array.isArray(saved.history)?saved.history.slice(-20).filter(x=>x&&typeof x==='object'):[]
        };
      }
    }catch(e){}
    return defaultState();
  }
  let state=safeRead();
  function store(){try{localStorage.setItem(storageKey,JSON.stringify(state));return true}catch(e){return false}}
  function actor(){
    const u=window.NEWSROOM_AUTH_USER;
    return u&&typeof u.name==='string'&&u.name.trim()?u.name.trim():'Demo Editor';
  }
  function addHistory(action,before,after,reason){
    state.history.push({
      action,from:before||null,to:after||null,reason:reason||'',
      at:new Date().toISOString(),actor:actor()
    });
    state.history=state.history.slice(-20);
  }
  function validDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&
    !Number.isNaN(Date.parse(v+'T12:00:00'))&&
    new Date(v+'T12:00:00').getFullYear()===Number(v.slice(0,4))&&
    new Date(v+'T12:00:00').getMonth()+1===Number(v.slice(5,7))&&
    new Date(v+'T12:00:00').getDate()===Number(v.slice(8,10));}
  function originalPublished(){
    const card=$(selectors.card);
    const dd=card?.querySelector('.nr-pub-meta:first-child dd');
    return dd?.textContent.trim()||'';
  }
  function originalStamp(){
    const raw=originalPublished();
    const match=raw.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s*,\s*(\d{1,2}):(\d{2})/);
    if(!match)return null;
    const month=months[match[2].slice(0,3).toLowerCase()];
    if(!month)return null;
    return match[3]+'-'+pad(month)+'-'+pad(Number(match[1]))+'T'+pad(Number(match[4]))+':'+match[5];
  }
  function stamp(date,time){return date&&time?date+'T'+time:''}
  function isAdvertorial(){return $(selectors.format)?.value==='Advertorial'}
  function activeOverride(){return isAdvertorial()&&state.enabled&&validDate(state.date)&&/^\d{2}:\d{2}$/.test(state.time) && !!state.reason.trim();}
  function formatStamp(date,time){
    if(!date||!time)return'';
    const [year,month,day]=date.split('-').map(Number);
    const label=new Date(year,month-1,day).toLocaleDateString('id-ID',
      {day:'numeric',month:'short',year:'numeric'});
    return label+', '+time+' WIB';
  }
  function auditLabel(entry){
    if(entry.action==='applied')return'Custom display date applied';
    if(entry.action==='disabled')return'Custom display date disabled';
    if(entry.action==='reset')return'Restored original display date';
    return'Display date updated';
  }
  function safeText(el,value){if(el)el.textContent=String(value??'')}
  function renderHistory(panel){
    const root=$('#nrBackdateHistory',panel);if(!root)return;
    root.replaceChildren();
    const count=$('#nrBackdateHistoryCount',panel);
    safeText(count,String(state.history.length));
    const history=state.history.slice().reverse();
    for(const entry of history){
      const item=document.createElement('div');item.className='nr-backdate-history-item';
      const strong=document.createElement('strong');
      strong.textContent=auditLabel(entry);
      const meta=document.createElement('span');
      const at=new Date(entry.at);
      meta.textContent=(Number.isNaN(at.getTime())?'':at.toLocaleString('id-ID'))+
        ' · '+String(entry.actor||'Demo Editor');
      const reason=document.createElement('p');
      reason.textContent=String(entry.reason||'');
      item.append(strong,meta,reason);root.appendChild(item);
    }
    const details=$('#nrBackdateAudit',panel);
    details.hidden=history.length===0;
  }
  function reviewSync(){
    const modal=$(selectors.review);if(!modal)return;
    let section=$('#nrBackdateReview',modal);
    if(!section){
      section=document.createElement('div');section.id='nrBackdateReview';
      section.className='nr-backdate-review';
      section.innerHTML='<strong>Custom Display Date · Advertorial</strong>'+
        '<div class="nr-backdate-review-grid"><div><span>Original Published</span><b data-nr-review-original></b></div>'+
        '<div><span>Display Date (Preview Only)</span><b data-nr-review-display></b></div></div>'+
        '<p>Original Published/Modified Date and schedule remain unchanged. Real CMS/front-end metadata integration is not enabled in this prototype.</p>';
      const note=$('.review-publish-note',modal);
      if(note)note.before(section);
      else $('.modal-body',modal)?.appendChild(section);
    }
    section.hidden=!activeOverride();
    if(!section.hidden){
      safeText($('[data-nr-review-original]',section),originalPublished());
      safeText($('[data-nr-review-display]',section),formatStamp(state.date,state.time));
    }
  }
  function refresh(panel){
    if(!panel)return;
    const on=isAdvertorial(),active=activeOverride();
    panel.hidden=!on;
    const toggle=$('#nrBackdateEnabled',panel);
    const fields=$('#nrBackdateFields',panel);
    const preview=$('#nrBackdatePreview',panel);
    const isFormOpen=!!toggle.checked;
    fields.hidden=!isFormOpen;
    preview.hidden=!active;
    safeText($('[data-nr-display-preview]',panel),active?formatStamp(state.date,state.time):'');
    safeText($('[data-nr-publish-original]',panel),originalPublished()||'Not available');
    const max=originalStamp()?.slice(0,10)||'';
    const date=$('#nrBackdateDate',panel);if(max)date.max=max;
    const applied=$('#nrBackdateAppliedLabel',panel);
    applied.hidden=!active;
    renderHistory(panel);
    reviewSync();
  }
  function message(panel,txt,isError=false){
    const status=$('#nrBackdateFeedback',panel);
    status.textContent=txt;
    status.classList.toggle('is-error',!!isError);
  }
  function validate(date,time,reason){
    if(!isAdvertorial())return'Custom Display Date is only available for Advertorial.';
    const original=originalStamp();
    if(!original)return'Original Published Date is unavailable. Backdate cannot be applied.';
    if(!validDate(date)||!/^\d{2}:\d{2}$/.test(time))return'Enter a valid display date and time.';
    if(stamp(date,time)>=original)return'Display Date must be earlier than the original Published Date.';
    if(reason.trim().length<10)return'Add a reason or client request (at least 10 characters).';
    return'';
  }
  function getPanel(){return $('#nrBackdatePanel')}
  function resetForm(panel){
    const date=$('#nrBackdateDate',panel),time=$('#nrBackdateTime',panel);
    const reason=$('#nrBackdateReason',panel);
    date.value=state.date||'';
    time.value=state.time||'';
    reason.value=state.reason||'';
  }
  function mount(){
    const card=$(selectors.card),format=$(selectors.format);
    if(!card||!format)return;
    let panel=getPanel();
    if(!panel){
      panel=document.createElement('section');
      panel.className='nr-backdate-panel';panel.id='nrBackdatePanel';
      panel.setAttribute('aria-label','Advertorial Custom Display Date');
      panel.innerHTML=
        '<div class="nr-backdate-title"><div><i data-lucide="calendar-clock"></i><strong>Custom Display Date</strong></div><span>Advertorial</span></div>'+
        '<p class="nr-backdate-intro">Atur tanggal yang ditampilkan untuk kebutuhan klien. Tanggal publikasi asli tidak berubah.</p>'+
        '<label class="nr-backdate-toggle"><span><strong>Use Custom Display Date</strong><small>Optional · displayed metadata only</small></span>'+
          '<span class="nr-backdate-switch"><input id="nrBackdateEnabled" type="checkbox" role="switch" aria-controls="nrBackdateFields"><span class="nr-backdate-track"></span></span></label>'+
        '<div class="nr-backdate-fields" id="nrBackdateFields" hidden>'+
          '<div class="nr-backdate-field-grid">'+
            '<label><span>Display Date <em>*</em></span><input id="nrBackdateDate" type="date" required></label>'+
            '<label><span>Time (WIB) <em>*</em></span><input id="nrBackdateTime" type="time" required></label>'+
          '</div>'+
          '<label class="nr-backdate-reason"><span>Reason / Client Request <em>*</em></span>'+
            '<textarea id="nrBackdateReason" rows="2" maxlength="240" placeholder="Contoh: Permintaan tanggal tampil kampanye advertorial klien"></textarea></label>'+
          '<div class="nr-backdate-actions"><button type="button" class="nr-backdate-primary" id="nrBackdateApply">Apply Display Date</button>'+
            '<button type="button" class="nr-backdate-reset" id="nrBackdateReset">Reset to Original</button></div>'+
        '</div>'+
        '<div class="nr-backdate-preview" id="nrBackdatePreview" hidden>'+
          '<span>Display Date <b id="nrBackdateAppliedLabel">Preview Only</b></span>'+
          '<strong data-nr-display-preview></strong></div>'+
        '<div class="nr-backdate-original-note"><i data-lucide="lock-keyhole"></i>'+
          '<span>Original: <b data-nr-publish-original></b>. Published / Modified date dan Schedule Publish tetap sama.</span></div>'+
        '<p class="nr-backdate-feedback" id="nrBackdateFeedback" role="status" aria-live="polite"></p>'+
        '<details class="nr-backdate-audit" id="nrBackdateAudit" hidden><summary>Change History (<span id="nrBackdateHistoryCount">0</span>)</summary>'+
          '<div id="nrBackdateHistory"></div></details>'+
        '<p class="nr-backdate-demo">Prototype only · Local draft & audit preview. Backend metadata and role permissions require IT integration.</p>';
      card.appendChild(panel);
      const originalFields=card.querySelector('dl');
      if(originalFields)originalFields.insertAdjacentElement('afterend',panel);
      $('#nrBackdateEnabled',panel).checked=state.enabled;
      resetForm(panel);
      const apply=()=> {
        if(!$('#nrBackdateEnabled',panel).checked)return;
        const date=$('#nrBackdateDate',panel).value,
          time=$('#nrBackdateTime',panel).value,
          reason=$('#nrBackdateReason',panel).value.trim();
        const error=validate(date,time,reason);
        if(error){message(panel,error,true);return;}
        const before=activeOverride()?stamp(state.date,state.time):null;
        state={...state,enabled:true,date,time,reason};
        addHistory('applied',before,stamp(date,time),reason);
        if(!store())message(panel,'Could not store local demo data. Check browser storage.',true);
        else message(panel,'Display Date preview applied. Original Published Date is unchanged.');
        refresh(panel);
      };
      $('#nrBackdateApply',panel).addEventListener('click',apply);
      $('#nrBackdateEnabled',panel).addEventListener('change',event=>{
        const on=event.target.checked;
        if(!on&&state.enabled){
          addHistory('disabled',stamp(state.date,state.time),null,'Custom display date disabled');
          state.enabled=false;store();
          message(panel,'Custom date disabled. Original Published Date is shown.');
        }else if(on&&state.date&&state.time&&state.reason){
          resetForm(panel);
          message(panel,'Review and apply the saved custom display date.');
        }else{
          message(panel,on?'Enter the display date, time and reason.':'');
        }
        refresh(panel);
      });
      $('#nrBackdateReset',panel).addEventListener('click',()=>{
        const old=stamp(state.date,state.time);
        if(old)addHistory('reset',old,null,'Reset to original Published Date');
        state={...state,enabled:false,date:'',time:'',reason:''};
        store();
        $('#nrBackdateEnabled',panel).checked=false;
        resetForm(panel);
        message(panel,'Custom date cleared. Original Published Date is unchanged.');
        refresh(panel);
      });
      for(const input of panel.querySelectorAll('input[type="date"],input[type="time"],textarea')){
        input.addEventListener('input',()=>{if($('#nrBackdateFeedback',panel).classList.contains('is-error'))message(panel,'')});
      }
      if(window.lucide?.createIcons)window.lucide.createIcons({nodes:[panel]});
    }
    refresh(panel);
  }
  function init(){
    const format=$(selectors.format);
    format?.addEventListener('change',()=>{
      // Non-Advertorial always shows the original date; saved demo override remains inert.
      if(!isAdvertorial()&&state.enabled){
        addHistory('disabled',stamp(state.date,state.time),null,'Editorial Format changed from Advertorial');
        state.enabled=false;store();
      }
      const panel=getPanel();if(panel){$('#nrBackdateEnabled',panel).checked=state.enabled;refresh(panel);}
    });
    const info=$('#infoPane');
    if(info){
      let queued=false;
      new MutationObserver(()=>{
        if(queued)return;queued=true;
        queueMicrotask(()=>{queued=false;const panel=getPanel();if(!panel||!panel.isConnected)mount();});
      }).observe(info,{childList:true,subtree:true});
    }
    mount();
  }
  window.NewsroomAdvertorialDisplayDate=Object.freeze({
    getDraft:()=>JSON.parse(JSON.stringify(state)),
    getMetadataPreview:()=>({
      editorialFormat:$(selectors.format)?.value||'',
      originalPublishedAt:originalPublished(),
      displayDateActive:activeOverride(),
      customDisplayDate:activeOverride()?stamp(state.date,state.time)+':00+07:00':null,
      displayDateReason:activeOverride()?state.reason:null,
      // This is a client preview, NOT a CMS publication action.
      backendPersisted:false
    })
  });
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
