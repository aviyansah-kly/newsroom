const {chromium}=require('playwright');
const {mkdirSync}=require('node:fs');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  mkdirSync('artifacts',{recursive:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>Boolean(window.sixdeskTiptap?.commands?.insertTable),null,{timeout:45000});
    await page.waitForSelector('[data-alt-add="text"]',{timeout:15000});
    const add=page.locator('[data-alt-add="text"]').first();
    if(await page.locator('.alt-content-card[data-type="text"]').count()===0)await add.click();
    const primary=page.locator('.alt-content-card[data-type="text"]:has(#tiptap-editor)').first();
    await primary.locator('#classicToolbar [data-nr-insert-table]').waitFor({state:'visible',timeout:20000});
    // Primary TipTap table: rows, columns and header option.
    await primary.locator('#classicToolbar [data-nr-insert-table]').click();
    const dialog=page.locator('#nrInsertTablePopover');
    await dialog.waitFor({state:'visible'});
    if(!await dialog.locator('#nrTableInsertPane').isVisible())
      throw Error('Outside a table the dialog must present an insertion grid');
    if(await dialog.locator('#nrTableEditActions').isVisible())
      throw Error('Table edit actions must be hidden during table creation');
    if(await dialog.locator('#nrTableGridPreview button').count()!==36)
      throw Error('Visual table picker must provide six by six selectable tiles');
    await dialog.locator('[data-nr-grid-row="4"][data-nr-grid-col="4"]').hover();
    if(!(await dialog.locator('#nrTableGridLabel').textContent()).includes('4 columns × 4 rows'))
      throw Error('Visual grid must preview hovered dimensions');
    await dialog.locator('#nrTableRows').fill('3');
    await dialog.locator('#nrTableCols').fill('4');
    if(!await dialog.locator('#nrTableWithHeader').isChecked())throw Error('Header row default should be enabled');
    await dialog.locator('[data-nr-table-action="insert"]').click();
    const primaryTable=primary.locator('#tiptap-editor .ProseMirror table');
    await primaryTable.waitFor({timeout:10000});
    if(await primaryTable.locator('tr').count()!==3||await primaryTable.locator('tr').first().locator('th').count()!==4)
      throw Error('TipTap table dimension/header mismatch');
    if(await primaryTable.locator('tr').last().locator('td').count()!==4)
      throw Error('TipTap table body cells mismatch');
    await primaryTable.locator('tr').nth(1).locator('td').first().click();
    await page.keyboard.type('Editable data');
    if(!(await primaryTable.innerText()).includes('Editable data'))throw Error('TipTap table cell typing failed');
    if(!(await page.evaluate(()=>window.sixdeskTiptap.getHTML())).includes('<table'))
      throw Error('TipTap table not serialized in editor HTML');
    await primary.locator('#classicToolbar [data-nr-insert-table]').click();
    if(!await dialog.locator('#nrTableEditActions').isVisible())throw Error('TipTap edit table actions absent');
    if(await dialog.locator('#nrTableInsertPane').isVisible())
      throw Error('Insertion controls must be hidden while editing an existing table');
    if((await dialog.locator('#nrTablePopoverTitle').textContent())!=='Edit Table')
      throw Error('Table editing needs a contextual heading');
    await dialog.locator('[data-nr-table-action="row"]').click();
    if(await primaryTable.locator('tr').count()!==4)throw Error('TipTap add row failed');
    await primaryTable.locator('tr').nth(1).locator('td').first().click();
    await primary.locator('#classicToolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="column"]').click();
    if(await primaryTable.locator('tr').nth(1).locator('td').count()!==5)throw Error('TipTap add column failed');
    await page.screenshot({path:'artifacts/wysiwyg-table-primary-light.png',fullPage:true});
    // Add another Text Block to exercise the native inline editor.
    await add.click();
    const miniCard=page.locator('.alt-content-card[data-type="text"]:has(.alt-mini-editor)').last();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').waitFor({state:'visible',timeout:20000});
    const miniEditor=miniCard.locator('.alt-mini-editor');
    await miniEditor.click();
    await page.keyboard.type('Intro text');
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('#nrTableRows').fill('3');
    await dialog.locator('#nrTableCols').fill('2');
    await dialog.locator('#nrTableWithHeader').uncheck();
    await dialog.locator('[data-nr-table-action="insert"]').click();
    const miniTable=miniEditor.locator('table.nr-editor-table');
    await miniTable.waitFor({timeout:10000});
    if(await miniTable.locator('tr').count()!==3||await miniTable.locator('th').count()!==0
      ||await miniTable.locator('tr').first().locator('td').count()!==2)
      throw Error('Mini-editor table dimensions without header mismatch');
    await miniTable.locator('tr').first().locator('td').first().click();
    await page.keyboard.type('Cell value');
    if(!(await miniTable.innerText()).includes('Cell value'))throw Error('Mini-editor table text not editable');
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    if(!await dialog.locator('#nrTableEditActions').isVisible())throw Error('Mini editor table actions absent');
    await dialog.locator('[data-nr-table-action="row"]').click();
    if(await miniTable.locator('tr').count()!==4)throw Error('Mini editor add row failed');
    await miniTable.locator('tr').nth(1).locator('td').first().click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="column"]').click();
    if(await miniTable.locator('tr').first().locator('td').count()!==3)throw Error('Mini editor add col failed');
    await miniTable.locator('tr').nth(1).locator('td').first().click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="header"]').click();
    if(await miniTable.locator('thead th').count()!==3)throw Error('Mini editor toggle header failed');
    await page.screenshot({path:'artifacts/wysiwyg-table-mini-light.png',fullPage:true});
    await page.evaluate(()=>{document.documentElement.dataset.theme='dark'});
    await page.waitForTimeout(150);
    await page.screenshot({path:'artifacts/wysiwyg-table-dark.png',fullPage:true});
    await page.setViewportSize({width:390,height:800});
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    const dims=await dialog.boundingBox();
    if(!dims||dims.x<0||dims.x+dims.width>391)throw Error('Mobile popover overflow');
    const dangerContrast=await dialog.locator('[data-nr-table-action="delete-table"]').evaluate(el=>{
      const style=getComputedStyle(el);
      const luminance=(rgb)=>{
        const channels=rgb.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)/255);
        return channels.reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*
          (v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0);
      };
      const fg=luminance(style.color),bg=luminance(style.backgroundColor);
      return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    });
    if(dangerContrast<4.5)throw Error('Mobile dark-mode Delete Table text contrast below 4.5:1');
    await page.screenshot({path:'artifacts/wysiwyg-table-mobile.png',fullPage:true});
    await dialog.locator('[data-nr-table-close]').first().click();
    // Run destructive CRUD checks on desktop; the 390px mobile step above
    // already verifies popup geometry without invoking the separate settings drawer.
    await page.setViewportSize({width:1440,height:900});
    // Regression: all destructive table actions stay scoped to the active table.
    await miniTable.locator('tbody tr').first().locator('td').first().click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="delete-column"]').click();
    if(await miniTable.locator('tbody tr').first().locator('td').count()!==2)
      throw Error('Mini editor delete column failed');
    await miniTable.locator('tbody tr').first().locator('td').first().click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="delete-row"]').click();
    if(await miniTable.locator('tr').count()!==3)throw Error('Mini editor delete row failed');
    await miniTable.locator('tbody tr').first().locator('td').first().click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(!await dialog.locator('[data-nr-table-action="delete-table"]').evaluate(el=>el.classList.contains('confirm-pending')))
      throw Error('Delete Table should require explicit confirmation');
    if(await miniEditor.locator('table.nr-editor-table').count()!==1)
      throw Error('First Delete Table click must not remove content');
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(await miniEditor.locator('table.nr-editor-table').count()!==0)
      throw Error('Mini editor delete table failed');
    if(!(await miniEditor.innerText()).includes('Intro text'))
      throw Error('Deleting table must preserve other Text Block content');
    await primaryTable.locator('tr').nth(1).locator('td').first().click();
    await primary.locator('#classicToolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(await primary.locator('#tiptap-editor .ProseMirror table').count()!==1)
      throw Error('First Delete Table click must not remove TipTap table');
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(await primary.locator('#tiptap-editor .ProseMirror table').count()!==0)
      throw Error('TipTap delete table failed');
    if(!(await page.evaluate(()=>window.sixdeskTiptap.getHTML())).includes('<p'))
      throw Error('Deleting table must retain article document');
    // Fast path: choose 2 columns × 3 rows in one click, no form submission.
    await miniEditor.click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-grid-row="3"][data-nr-grid-col="2"]').click();
    const oneClickTable=miniEditor.locator('table.nr-editor-table');
    if(await oneClickTable.count()!==1||await oneClickTable.locator('tr').count()!==3
      ||await oneClickTable.locator('tr').first().locator('th,td').count()!==2)
      throw Error('One click visual grid picker should immediately insert 2 x 3 table');
    // Keyboard: first move the caret into the paragraph AFTER the new table,
    // so reopening Table correctly uses Insert mode rather than Edit Table mode.
    await miniEditor.evaluate(el=>{
      const paragraphs=[...el.querySelectorAll(':scope > p')];
      const after=paragraphs[paragraphs.length-1];
      if(!after)throw Error('Mini editor must preserve a paragraph after inserted table');
      const range=document.createRange();
      range.selectNodeContents(after);range.collapse(false);
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      el.focus();
    });
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    if(!await dialog.locator('#nrTableInsertPane').isVisible())
      throw Error('Inserting after an existing table must present the table size picker');
    await dialog.locator('[data-nr-grid-row="3"][data-nr-grid-col="3"]').focus();
    await page.keyboard.press('ArrowRight');
    if((await page.locator(':focus').getAttribute('data-nr-grid-col'))!=='4')
      throw Error('Grid picker keyboard arrow navigation failed');
    await page.keyboard.press('Escape');
    if(await dialog.isVisible())throw Error('Escape must close the table picker');
    if(!await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').evaluate(el=>el===document.activeElement))
      throw Error('Escape must restore focus to the table button');
    // All visible tiles must insert the dimensions they show, including 1×1.
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    await dialog.locator('[data-nr-grid-row="1"][data-nr-grid-col="1"]').click();
    if(await miniEditor.locator('table.nr-editor-table').count()!==2)
      throw Error('One-by-one grid choice must create a second table');
    const smallTable=miniEditor.locator('table.nr-editor-table').last();
    if(await smallTable.locator('tr').count()!==1||
       await smallTable.locator('tr').first().locator('th,td').count()!==1)
      throw Error('One-by-one visual grid choice must not silently become 2×2');
    // The last row/column must not bypass whole-table deletion confirmation.
    await smallTable.locator('th,td').click();
    await miniCard.locator('.alt-mini-toolbar [data-nr-insert-table]').click();
    if(!await dialog.locator('[data-nr-table-action="delete-row"]').isDisabled()
      ||!await dialog.locator('[data-nr-table-action="delete-column"]').isDisabled())
      throw Error('Delete Row and Delete Column must not remove an entire single-cell table');
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(await miniEditor.locator('table.nr-editor-table').count()!==2)
      throw Error('A single-cell table still requires confirmation before deletion');
    await dialog.locator('[data-nr-table-action="delete-table"]').click();
    if(await miniEditor.locator('table.nr-editor-table').count()!==1)
      throw Error('Confirming deletion must remove only the selected single-cell table');
    if(errors.length)throw Error('Browser runtime errors: '+errors.slice(0,5).join('; '));
    console.log('PASS: Primary TipTap TableKit, mini WYSIWYG table, editing controls, Light/Dark and mobile');
  }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
