/* Newsroom WYSIWYG Insert Table.
 * Isolated enhancement for primary Tiptap and additional contenteditable Text Blocks.
 * No CMS backend changes or global editor commands replaced.
 */
(function(){
  'use strict';
  if(window.newsroomInlineTableReady)return;
  window.newsroomInlineTableReady=true;

  const rangeByEditor=new WeakMap();
  const cellByEditor=new WeakMap();
  let popover=null,active=null;
  const rootSelector='body.alt-editor-layout';
  const textCard='.alt-content-card[data-type="text"]';
  const buttonsSelector='[data-nr-insert-table]';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
  function miniOf(button){return button.closest(textCard)?.querySelector('.alt-mini-editor')||null;}
  function editorOf(button){
    const mini=miniOf(button);
    if(mini)return {kind:'mini',editable:mini};
    const tip=window.sixdeskTiptap;
    if(tip && button.closest('#classicToolbar'))return {kind:'tiptap',editor:tip};
    return null;
  }
  function storedRange(editable){
    const selection=window.getSelection();
    if(selection?.rangeCount){
      const range=selection.getRangeAt(0);
      if(editable.contains(range.commonAncestorContainer))return range.cloneRange();
    }
    const prior=rangeByEditor.get(editable);
    return prior&&editable.contains(prior.commonAncestorContainer)?prior.cloneRange():null;
  }
  function insideCell(editable,range){
    const node=range?.startContainer;
    const element=node?.nodeType===1?node:node?.parentElement;
    const cell=element?.closest?.('td,th');
    return cell&&editable.contains(cell)?cell:null;
  }
  document.addEventListener('selectionchange',()=>{
    const selection=window.getSelection();
    if(!selection?.rangeCount)return;
    const range=selection.getRangeAt(0);
    const node=range.startContainer;
    const element=node?.nodeType===1?node:node?.parentElement;
    const editable=element?.closest?.('.alt-mini-editor');
    if(editable){
      rangeByEditor.set(editable,range.cloneRange());
      const cell=element.closest('td,th');
      if(cell&&editable.contains(cell))cellByEditor.set(editable,cell);
      else cellByEditor.delete(editable);
    }
  });
  function ensurePopover(){
    if(popover)return popover;
    popover=document.createElement('section');
    popover.id='nrInsertTablePopover';
    popover.className='nr-insert-table-popover';
    popover.setAttribute('role','dialog');
    popover.setAttribute('aria-label','Insert Table');
    popover.hidden=true;
    popover.innerHTML=
      '<div class="nr-table-popup-head"><strong>Insert Table</strong><button type="button" data-nr-table-close aria-label="Close"><i data-lucide="x"></i></button></div>'+
      '<div class="nr-table-popup-body">'+
        '<div class="nr-table-dimensions">'+
          '<label><span>Rows</span><input id="nrTableRows" type="number" inputmode="numeric" min="2" max="12" step="1" value="3"></label>'+
          '<label><span>Columns</span><input id="nrTableCols" type="number" inputmode="numeric" min="2" max="12" step="1" value="3"></label>'+
        '</div>'+
        '<label class="nr-table-head-option"><input id="nrTableWithHeader" type="checkbox" checked><span>Header Row</span></label>'+
        '<div class="nr-table-grid-wrap"><div id="nrTableGridPreview" class="nr-table-grid-preview" aria-hidden="true"></div><span id="nrTableGridLabel">3 × 3</span></div>'+
        '<div class="nr-table-popup-actions"><button type="button" data-nr-table-close>Cancel</button><button type="button" class="nr-table-primary" data-nr-table-action="insert"><i data-lucide="table-2"></i>Insert Table</button></div>'+
        '<div id="nrTableEditActions" class="nr-table-edit-actions" hidden>'+
          '<span class="nr-table-edit-label">Edit Selected Table</span>'+
          '<div class="nr-table-edit-grid">'+
            '<button type="button" data-nr-table-action="row">Add Row Below</button>'+
            '<button type="button" data-nr-table-action="column">Add Column Right</button>'+
            '<button type="button" data-nr-table-action="delete-row">Delete Row</button>'+
            '<button type="button" data-nr-table-action="delete-column">Delete Column</button>'+
            '<button type="button" data-nr-table-action="header">Toggle Header Row</button>'+
            '<button type="button" class="nr-table-danger" data-nr-table-action="delete-table">Delete Table</button>'+
          '</div>'+
        '</div>'+
      '</div>';
    document.body.appendChild(popover);
    if(window.lucide?.createIcons)window.lucide.createIcons({nodes:[popover]});
    const refresh=()=>{
      const rows=clamp(popover.querySelector('#nrTableRows').value,2,12);
      const cols=clamp(popover.querySelector('#nrTableCols').value,2,12);
      const grid=popover.querySelector('#nrTableGridPreview');
      grid.replaceChildren();
      grid.style.gridTemplateColumns='repeat('+Math.min(cols,6)+',minmax(0,1fr))';
      for(let i=0;i<Math.min(rows,6)*Math.min(cols,6);i++){
        const cell=document.createElement('span');
        if(i<Math.min(cols,6) && popover.querySelector('#nrTableWithHeader').checked)cell.className='is-header';
        grid.appendChild(cell);
      }
      popover.querySelector('#nrTableGridLabel').textContent=rows+' × '+cols+(rows>6||cols>6?' (preview 6 × 6)':'');
    };
    popover.addEventListener('input',refresh);
    popover.addEventListener('change',refresh);
    popover.addEventListener('click',event=>{
      if(event.target.closest('[data-nr-table-close]')){close();return;}
      const action=event.target.closest('[data-nr-table-action]')?.dataset.nrTableAction;
      if(!action||!active)return;
      if(action==='insert')insertTable();
      else editTable(action);
    });
    refresh();
    return popover;
  }
  function positionPopover(trigger){
    const p=ensurePopover();
    const rect=trigger.getBoundingClientRect();
    const width=Math.min(328,window.innerWidth-20);
    p.style.width=width+'px';
    const left=Math.max(10,Math.min(window.innerWidth-width-10,rect.left));
    p.style.left=Math.round(left)+'px';
    p.style.top='10px';
    const height=p.getBoundingClientRect().height;
    const below=rect.bottom+8,above=rect.top-height-8;
    const top=below+height<=window.innerHeight-10?below:above>=10?above:Math.max(10,window.innerHeight-height-10);
    p.style.top=Math.round(top)+'px';
  }
  function resolveMiniCell(context){
    const range=context.range||rangeByEditor.get(context.editable);
    const cell=insideCell(context.editable,range) || cellByEditor.get(context.editable);
    return cell&&context.editable.contains(cell)?cell:null;
  }
  function open(trigger){
    const context=editorOf(trigger);
    if(!context)return;
    if(active?.trigger===trigger && popover&&!popover.hidden){close();return;}
    close();
    active={...context,trigger};
    if(context.kind==='mini')active.range=storedRange(context.editable);
    if(context.kind==='mini')active.cell=resolveMiniCell(active);
    const p=ensurePopover();
    const inTable=context.kind==='mini'?!!active.cell?.closest('table'):
      !!context.editor.isActive('table');
    p.querySelector('#nrTableEditActions').hidden=!inTable;
    p.hidden=false;
    positionPopover(trigger);
    trigger.setAttribute('aria-expanded','true');
    p.querySelector('#nrTableRows').focus();
  }
  function close(){
    if(active?.trigger)active.trigger.setAttribute('aria-expanded','false');
    if(popover)popover.hidden=true;
    active=null;
  }
  function buildHTML(rows,cols,header){
    let output='<table class="nr-editor-table" data-nr-editor-table="true" aria-label="Article Table">';
    if(header){
      output+='<thead><tr>';
      for(let i=0;i<cols;i++)output+='<th scope="col"><br></th>';
      output+='</tr></thead>';
    }
    output+='<tbody>';
    for(let r=header?1:0;r<rows;r++){
      output+='<tr>';
      for(let c=0;c<cols;c++)output+='<td><br></td>';
      output+='</tr>';
    }
    return output+'</tbody></table><p><br></p>';
  }
  function notify(editable){
    editable.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function focusCell(cell){
    if(!cell?.isConnected)return;
    const range=document.createRange();
    range.selectNodeContents(cell);range.collapse(true);
    const selection=window.getSelection();
    selection.removeAllRanges();selection.addRange(range);
    cell.closest('[contenteditable="true"]')?.focus();
  }
  function insertTable(){
    const context=active;if(!context)return;
    const rows=clamp(popover.querySelector('#nrTableRows').value,2,12);
    const cols=clamp(popover.querySelector('#nrTableCols').value,2,12);
    const header=popover.querySelector('#nrTableWithHeader').checked;
    popover.querySelector('#nrTableRows').value=String(rows);
    popover.querySelector('#nrTableCols').value=String(cols);
    if(context.kind==='tiptap'){
      const tip=context.editor;
      const success=tip.chain().focus().insertTable({rows,cols,withHeaderRow:header}).run();
      if(!success){popover.querySelector('#nrTableGridLabel').textContent='Could not insert table';return;}
    }else{
      const editable=context.editable;
      editable.focus();
      const selection=window.getSelection();
      const range=context.range&&editable.contains(context.range.commonAncestorContainer)?
        context.range.cloneRange():null;
      if(range){selection.removeAllRanges();selection.addRange(range);}
      else{
        const atEnd=document.createRange();atEnd.selectNodeContents(editable);atEnd.collapse(false);
        selection.removeAllRanges();selection.addRange(atEnd);
      }
      const prior=new Set(editable.querySelectorAll('table'));
      document.execCommand('insertHTML',false,buildHTML(rows,cols,header));
      const table=[...editable.querySelectorAll('table')].find(item=>!prior.has(item));
      if(!table){popover.querySelector('#nrTableGridLabel').textContent='Could not insert table';return;}
      table.classList.add('nr-editor-table');
      notify(editable);
      const first=table.querySelector('th,td');
      if(first)requestAnimationFrame(()=>focusCell(first));
    }
    close();
  }
  function makeMiniRow(table,after){
    const count=table.rows[0]?.cells.length||1;
    const row=document.createElement('tr');
    for(let i=0;i<count;i++){
      const cell=document.createElement('td');cell.appendChild(document.createElement('br'));row.appendChild(cell);
    }
    const body=table.tBodies[0]||table;
    if(after?.parentElement===body)after.after(row);
    else body.prepend(row);
    return row;
  }
  function editMiniTable(context,action){
    const editable=context.editable,cell=context.cell;
    const table=cell?.closest('table');
    if(!table||!editable.contains(table))return false;
    const row=cell.closest('tr');
    const columnIndex=Array.from(row.cells).indexOf(cell);
    let target=cell;
    if(action==='row')target=makeMiniRow(table,row).cells[Math.max(0,columnIndex)];
    else if(action==='column'){
      for(const tr of table.rows){
        const isHeader=tr.parentElement?.tagName==='THEAD';
        const newCell=document.createElement(isHeader?'th':'td');
        if(isHeader)newCell.scope='col';
        newCell.appendChild(document.createElement('br'));
        const after=tr.cells[columnIndex];
        if(after)after.after(newCell);else tr.appendChild(newCell);
        if(tr===row)target=newCell;
      }
    }else if(action==='delete-row'){
      if(table.rows.length<=1){table.remove();target=null;}
      else {target=row.nextElementSibling?.cells[0]||row.previousElementSibling?.cells[0]||null;row.remove();}
    }else if(action==='delete-column'){
      if(row.cells.length<=1){table.remove();target=null;}
      else {
        for(const tr of table.rows)tr.cells[columnIndex]?.remove();
        target=row.cells[Math.min(columnIndex,row.cells.length-1)]||null;
      }
    }else if(action==='delete-table'){table.remove();target=null;}
    else if(action==='header'){
      if(table.tHead){
        const head=table.tHead.rows[0],body=table.tBodies[0]||table.createTBody();
        const tr=document.createElement('tr');
        [...head.cells].forEach(c=>{const td=document.createElement('td');td.innerHTML=c.innerHTML;tr.appendChild(td)});
        body.prepend(tr);table.deleteTHead();target=tr.cells[columnIndex]||tr.cells[0];
      }else{
        const tr=table.tBodies[0]?.rows[0];
        if(tr){
          const header=table.createTHead();const headRow=header.insertRow();
          [...tr.cells].forEach(c=>{const th=document.createElement('th');th.scope='col';th.innerHTML=c.innerHTML;headRow.appendChild(th)});
          tr.remove();target=headRow.cells[columnIndex]||headRow.cells[0];
        }
      }
    }
    notify(editable);
    if(target)requestAnimationFrame(()=>focusCell(target));
    else requestAnimationFrame(()=>editable.focus());
    return true;
  }
  function editTable(action){
    const context=active;if(!context)return;
    if(context.kind==='tiptap'){
      const commands={
        row:'addRowAfter',column:'addColumnAfter','delete-row':'deleteRow',
        'delete-column':'deleteColumn',header:'toggleHeaderRow','delete-table':'deleteTable'
      };
      const method=commands[action],tip=context.editor;
      if(!method||typeof tip.chain().focus()[method]!=='function')return;
      tip.chain().focus()[method]().run();
    }else editMiniTable(context,action);
    close();
  }
  function makeTrigger(toolbar){
    if(!toolbar||toolbar.querySelector(buttonsSelector))return;
    const classic=toolbar.id==='classicToolbar';
    const group=toolbar.querySelector(classic?'.alt-toolbar-group:has([data-v16-insert="embed"])':
      '.alt-toolbar-group:has([data-mini-insert="embed"])')||toolbar.lastElementChild||toolbar;
    const button=document.createElement('button');
    button.type='button';button.className='alt-editorial-btn nr-table-insert-trigger';
    button.dataset.nrInsertTable='';button.title='Insert Table';
    button.setAttribute('aria-label','Insert Table');
    button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
    button.innerHTML='<i data-lucide="table-2"></i><span>Table</span>';
    group.appendChild(button);
    if(window.lucide?.createIcons)window.lucide.createIcons({nodes:[button]});
  }
  function scan(){
    document.querySelectorAll(textCard+' .alt-mini-toolbar').forEach(makeTrigger);
    const main=document.querySelector('#classicToolbar');
    if(main)makeTrigger(main);
  }
  document.addEventListener('pointerdown',event=>{
    const trigger=event.target.closest(buttonsSelector);
    if(trigger){
      const mini=miniOf(trigger);
      if(mini){const range=storedRange(mini);if(range)rangeByEditor.set(mini,range);}
      return;
    }
    if(popover&&!popover.hidden&&!popover.contains(event.target)){close();}
  },true);
  document.addEventListener('click',event=>{
    const trigger=event.target.closest(buttonsSelector);
    if(!trigger)return;
    event.preventDefault();event.stopPropagation();
    open(trigger);
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&popover&&!popover.hidden){event.preventDefault();close();}
  },true);
  let scheduled=false;
  function scheduleScan(){
    if(scheduled)return;scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;scan()});
  }
  function init(){
    if(!document.querySelector(rootSelector))return;
    scan();
    const observer=new MutationObserver(mutations=>{
      if(mutations.some(m=>[...m.addedNodes].some(n=>n.nodeType===1 &&
        (n.matches?.('.alt-mini-toolbar,#classicToolbar,.alt-content-card') ||
        n.querySelector?.('.alt-mini-toolbar,#classicToolbar,.alt-content-card')))))scheduleScan();
    });
    observer.observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
