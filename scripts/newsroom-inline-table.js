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
    popover.setAttribute('aria-label','Table actions');
    popover.hidden=true;
    popover.innerHTML=
      '<div class="nr-table-popup-head"><div><strong id="nrTablePopoverTitle">Insert Table</strong><small id="nrTablePopoverSubtitle">Pilih ukuran tabel</small></div><button type="button" data-nr-table-close aria-label="Close"><i data-lucide="x"></i></button></div>'+
      '<div class="nr-table-popup-body">'+
        '<div id="nrTableInsertPane" class="nr-table-insert-pane">'+
          '<div class="nr-table-grid-caption"><span>Choose a size</span><strong id="nrTableGridLabel" aria-live="polite">3 × 3</strong></div>'+
          '<div id="nrTableGridPreview" class="nr-table-grid-preview" role="group" aria-label="Choose table dimensions, click to insert"></div>'+
          '<p class="nr-table-tip">Click a square to insert the table instantly.</p>'+
          '<div class="nr-table-custom-label">Custom Size <span>up to 12 × 12</span></div>'+
          '<div class="nr-table-dimensions">'+
            '<label><span>Rows</span><input id="nrTableRows" type="number" inputmode="numeric" min="1" max="12" step="1" value="3"></label>'+
            '<label><span>Columns</span><input id="nrTableCols" type="number" inputmode="numeric" min="1" max="12" step="1" value="3"></label>'+
          '</div>'+
          '<label class="nr-table-head-option"><input id="nrTableWithHeader" type="checkbox" checked><span>Header Row</span></label>'+
          '<div class="nr-table-popup-actions"><button type="button" data-nr-table-close>Cancel</button><button type="button" class="nr-table-primary" data-nr-table-action="insert"><i data-lucide="table-2"></i>Insert Table</button></div>'+
        '</div>'+
        '<div id="nrTableEditActions" class="nr-table-edit-actions" hidden>'+
          '<p class="nr-table-tip">Actions apply to the selected table cell.</p>'+
          '<div class="nr-table-edit-section"><span class="nr-table-edit-label">Add</span><div class="nr-table-edit-grid">'+
            '<button type="button" data-nr-table-action="row"><i data-lucide="rows-3"></i>Add Row Below</button>'+
            '<button type="button" data-nr-table-action="column"><i data-lucide="columns-3"></i>Add Column Right</button>'+
          '</div></div>'+
          '<div class="nr-table-edit-section"><span class="nr-table-edit-label">Structure</span><div class="nr-table-edit-grid">'+
            '<button type="button" data-nr-table-action="header"><i data-lucide="heading"></i><span id="nrTableHeaderAction">Toggle Header Row</span></button>'+
          '</div></div>'+
          '<div class="nr-table-edit-section"><span class="nr-table-edit-label">Remove</span><div class="nr-table-edit-grid">'+
            '<button type="button" data-nr-table-action="delete-row">Delete Row</button>'+
            '<button type="button" data-nr-table-action="delete-column">Delete Column</button>'+
            '<button type="button" class="nr-table-danger" data-nr-table-action="delete-table">Delete Table</button>'+
          '</div></div>'+
        '</div>'+
      '</div>';
    document.body.appendChild(popover);
    if(window.lucide?.createIcons)window.lucide.createIcons({nodes:[popover]});
    const grid=popover.querySelector('#nrTableGridPreview');
    let hover=null;
    const paint=(size)=>{
      const rows=size?.rows||clamp(popover.querySelector('#nrTableRows').value,1,12);
      const cols=size?.cols||clamp(popover.querySelector('#nrTableCols').value,1,12);
      const header=popover.querySelector('#nrTableWithHeader').checked;
      grid.querySelectorAll('[data-nr-grid-row]').forEach(button=>{
        const row=Number(button.dataset.nrGridRow),col=Number(button.dataset.nrGridCol);
        const selected=row<=rows&&col<=cols;
        button.classList.toggle('is-selected',selected);
        button.classList.toggle('is-header',selected&&row===1&&header);
      });
      popover.querySelector('#nrTableGridLabel').textContent=cols+' columns × '+rows+' rows';
    };
    for(let row=1;row<=6;row++)for(let col=1;col<=6;col++){
      const tile=document.createElement('button');tile.type='button';
      tile.dataset.nrGridRow=String(row);tile.dataset.nrGridCol=String(col);
      tile.setAttribute('aria-label',col+' columns, '+row+' rows. Click to insert table');
      tile.title=col+' × '+row;tile.tabIndex=-1;
      grid.appendChild(tile);
    }
    grid.querySelector('[data-nr-grid-row="3"][data-nr-grid-col="3"]').tabIndex=0;
    const refresh=()=>paint(hover);
    grid.addEventListener('mouseover',event=>{
      const tile=event.target.closest('[data-nr-grid-row]');
      if(tile){hover={rows:Number(tile.dataset.nrGridRow),cols:Number(tile.dataset.nrGridCol)};paint(hover);}
    });
    grid.addEventListener('mouseleave',()=>{hover=null;paint();});
    grid.addEventListener('focusin',event=>{
      const tile=event.target.closest('[data-nr-grid-row]');
      if(tile){hover={rows:Number(tile.dataset.nrGridRow),cols:Number(tile.dataset.nrGridCol)};paint(hover);}
    });
    grid.addEventListener('focusout',event=>{
      if(!grid.contains(event.relatedTarget)){hover=null;paint();}
    });
    grid.addEventListener('keydown',event=>{
      const tile=event.target.closest('[data-nr-grid-row]');
      if(!tile)return;
      const moves={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
      const move=moves[event.key];if(!move)return;
      event.preventDefault();
      const row=clamp(Number(tile.dataset.nrGridRow)+move[0],1,6);
      const col=clamp(Number(tile.dataset.nrGridCol)+move[1],1,6);
      const next=grid.querySelector('[data-nr-grid-row="'+row+'"][data-nr-grid-col="'+col+'"]');
      tile.tabIndex=-1;next.tabIndex=0;next.focus();
    });
    popover.addEventListener('input',refresh);
    popover.addEventListener('change',refresh);
    popover.addEventListener('click',event=>{
      if(event.target.closest('[data-nr-table-close]')){close(true);return;}
      const tile=event.target.closest('[data-nr-grid-row]');
      if(tile&&active){
        popover.querySelector('#nrTableRows').value=tile.dataset.nrGridRow;
        popover.querySelector('#nrTableCols').value=tile.dataset.nrGridCol;
        insertTable();return;
      }
      const action=event.target.closest('[data-nr-table-action]')?.dataset.nrTableAction;
      if(!action||!active)return;
      const deletion=popover.querySelector('[data-nr-table-action="delete-table"]');
      if(action==='delete-table'&&!deletion.classList.contains('confirm-pending')){
        deletion.classList.add('confirm-pending');deletion.textContent='Confirm Delete Table';
        deletion.focus();return;
      }
      if(deletion&&action!=='delete-table')resetDeleteConfirmation();
      if(action==='insert')insertTable();
      else editTable(action);
    });
    paint();
    return popover;
  }
  function resetDeleteConfirmation(){
    const btn=popover?.querySelector('[data-nr-table-action="delete-table"]');
    if(btn){btn.classList.remove('confirm-pending');btn.textContent='Delete Table';}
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
    resetDeleteConfirmation();
    p.querySelector('#nrTableEditActions').hidden=!inTable;
    p.querySelector('#nrTableInsertPane').hidden=inTable;
    p.querySelector('#nrTablePopoverTitle').textContent=inTable?'Edit Table':'Insert Table';
    p.querySelector('#nrTablePopoverSubtitle').textContent=inTable?'Manage rows and columns':'Choose table dimensions';
    p.dataset.mode=inTable?'edit':'insert';
    if(inTable){
      const table=context.kind==='mini'?active.cell?.closest('table'):null;
      const hasHeader=context.kind==='mini'?!!table?.tHead:context.editor.isActive('tableHeader');
      p.querySelector('#nrTableHeaderAction').textContent=hasHeader?'Remove Header Row':'Toggle Header Row';
      for(const [action,disable] of [
        ['delete-row',!!table && table.rows.length<=1],
        ['delete-column',!!table && active.cell.parentElement.cells.length<=1]
      ]){
        const button=p.querySelector('[data-nr-table-action="'+action+'"]');
        button.disabled=disable;
        button.title=disable?'Use Delete Table to remove the last row or column':'';
      }
    }
    p.hidden=false;
    positionPopover(trigger);
    trigger.setAttribute('aria-expanded','true');
    (inTable?p.querySelector('[data-nr-table-action="row"]'):p.querySelector('[data-nr-grid-row="3"][data-nr-grid-col="3"]')).focus();
  }
  function close(restoreFocus=false){
    const trigger=active?.trigger;
    if(trigger)trigger.setAttribute('aria-expanded','false');
    if(popover)popover.hidden=true;
    resetDeleteConfirmation();
    active=null;
    if(restoreFocus&&trigger?.isConnected)trigger.focus();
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
    const rows=clamp(popover.querySelector('#nrTableRows').value,1,12);
    const cols=clamp(popover.querySelector('#nrTableCols').value,1,12);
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
      if(table.rows.length<=1)return false;
      target=row.nextElementSibling?.cells[0]||row.previousElementSibling?.cells[0]||null;
      row.remove();
    }else if(action==='delete-column'){
      if(row.cells.length<=1)return false;
      for(const tr of table.rows)tr.cells[columnIndex]?.remove();
      target=row.cells[Math.min(columnIndex,row.cells.length-1)]||null;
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
    if(event.key==='Escape'&&popover&&!popover.hidden){event.preventDefault();close(true);}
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
