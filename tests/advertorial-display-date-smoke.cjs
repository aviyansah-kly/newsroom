const {chromium}=require('playwright');
const {mkdirSync}=require('node:fs');
const assert=(ok,message)=>{if(!ok)throw Error(message)};
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  mkdirSync('artifacts',{recursive:true});
  try{
    await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded',timeout:60000});
    const panel=page.locator('#nrBackdatePanel');
    await panel.waitFor({state:'attached',timeout:45000});
    await page.waitForFunction(()=>Boolean(window.NewsroomAdvertorialDisplayDate),null,{timeout:15000});
    const original=await page.locator('#nrPublicationStatusPreview .nr-pub-meta').first().locator('dd').textContent();
    const modified=await page.locator('#nrPublicationStatusPreview .nr-pub-meta').nth(1).locator('dd').textContent();
    const originalSchedule=await page.locator('#publishDate').inputValue();
    const originalTime=await page.locator('#publishTime').inputValue();
    assert(original.includes('12 Oct 2026'),'Original publication date fixture unavailable');
    assert(!await panel.isVisible(),'Custom display date must be hidden for Standard articles');
    await page.locator('#articleType').selectOption('Advertorial');
    await panel.waitFor({state:'visible',timeout:5000});
    assert(await panel.locator('.nr-backdate-title').textContent()!=='','Advertorial control title missing');
    assert(!await panel.locator('#nrBackdateFields').isVisible(),'Fields should start collapsed');
    await panel.locator('#nrBackdateEnabled').check();
    assert(await panel.locator('#nrBackdateFields').isVisible(),'Enable must reveal custom-date fields');
    // The actual published date, modified date and scheduled publish inputs are immutable.
    await panel.locator('#nrBackdateDate').fill('2026-10-15');
    await panel.locator('#nrBackdateTime').fill('08:30');
    await panel.locator('#nrBackdateReason').fill('Client requested campaign publishing display date');
    await panel.locator('#nrBackdateApply').click();
    assert((await panel.locator('#nrBackdateFeedback').textContent()).includes('earlier'),'Backdate must reject newer dates');
    let metadata=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getMetadataPreview());
    assert(!metadata.displayDateActive,'Invalid dates must not become active');
    await panel.locator('#nrBackdateDate').fill('2026-10-10');
    await panel.locator('#nrBackdateReason').fill('Short');
    await panel.locator('#nrBackdateApply').click();
    assert((await panel.locator('#nrBackdateFeedback').textContent()).includes('10 characters'),'Reason should be mandatory');
    await panel.locator('#nrBackdateReason').fill('Client requested an older display date for advertorial campaign');
    await panel.locator('#nrBackdateApply').click();
    assert(await panel.locator('#nrBackdatePreview').isVisible(),'Successful custom date must appear separately');
    assert((await panel.locator('[data-nr-display-preview]').textContent()).includes('10 Okt 2026'),
      'Backdate preview must format WIB date');
    metadata=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getMetadataPreview());
    assert(metadata.displayDateActive,'Accepted custom date must be activated');
    assert(metadata.customDisplayDate==='2026-10-10T08:30:00+07:00','Backdate metadata must use WIB offset');
    assert(metadata.backendPersisted===false,'Prototype must not claim CMS persistence');
    assert(metadata.originalPublishedAt===original,'Original date must remain unchanged');
    assert(await page.locator('#nrPublicationStatusPreview .nr-pub-meta').first().locator('dd').textContent()===original,
      'Original Published Date UI must be immutable');
    assert(await page.locator('#nrPublicationStatusPreview .nr-pub-meta').nth(1).locator('dd').textContent()===modified,
      'Modified Date UI must be immutable');
    assert(await page.locator('#publishDate').inputValue()===originalSchedule&&
      await page.locator('#publishTime').inputValue()===originalTime,
      'Scheduled publication fields must not be modified by backdate');
    const history=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getDraft().history);
    assert(history.length===1&&history[0].reason.includes('Client requested'),'Local change history must record a reason');
    await panel.locator('#nrBackdateAudit summary').click();
    assert(await panel.locator('.nr-backdate-history-item').count()===1,'Audit UI should show change');
    const review=page.locator('#reviewPublishModal');
    assert(await review.locator('#nrBackdateReview').count()===1,'Review Publish must contain custom-date summary');
    assert(!(await review.locator('#nrBackdateReview').getAttribute('hidden')),'Applied custom date review must be visible');
    assert((await review.locator('[data-nr-review-original]').textContent())===original,'Review original timestamp should match');
    await panel.locator('#nrBackdateAudit summary').click();
    await page.screenshot({path:'artifacts/advertorial-backdate-desktop-light.png',fullPage:true});
    // Verify custom date survives reload separately from Tiptap article body.
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#nrBackdatePanel').waitFor({state:'attached',timeout:45000});
    if(await page.locator('#articleType').inputValue()!=='Advertorial')
      await page.locator('#articleType').selectOption('Advertorial');
    let saved=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getMetadataPreview());
    assert(saved.displayDateActive&&saved.customDisplayDate==='2026-10-10T08:30:00+07:00',
      'Local custom-date draft must survive reload');
    await page.locator('#nrBackdateEnabled').uncheck();
    assert(!await page.locator('#nrBackdatePreview').isVisible(),'Disabling custom date must restore original preview');
    const afterDisabled=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getDraft());
    assert(!afterDisabled.enabled && afterDisabled.date==='2026-10-10',
      'Disabling must retain saved custom fields for later reuse');
    await page.locator('#nrBackdateEnabled').check();
    await page.locator('#nrBackdateApply').click();
    assert(await page.locator('#nrBackdatePreview').isVisible(),'Re-enable + Apply must restore backdate');
    const nonAdvertorialOption=await page.locator('#articleType option').evaluateAll(options=>
      options.map(option=>option.value).find(value=>value&&value!=='Advertorial'));
    assert(!!nonAdvertorialOption,'Editorial Format should provide a non-advertorial option');
    await page.locator('#articleType').selectOption(nonAdvertorialOption);
    assert(!await panel.isVisible(),'Switching to Standard must hide Advertorial-only control');
    saved=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getMetadataPreview());
    assert(saved.displayDateActive===false,'Standard articles must never inherit an active Advertorial backdate');
    await page.locator('#articleType').selectOption('Advertorial');
    await panel.locator('#nrBackdateEnabled').check();
    await panel.locator('#nrBackdateReset').click();
    saved=await page.evaluate(()=>window.NewsroomAdvertorialDisplayDate.getDraft());
    assert(!saved.enabled&&!saved.date&&!saved.time&&!saved.reason,'Reset must clear custom date');
    assert(saved.history.some(x=>x.action==='reset'),'Reset must be auditable in local demo');
    assert((await page.locator('#nrPublicationStatusPreview .nr-pub-meta').first().locator('dd').textContent())===original,
      'Reset must never mutate original date');
    // Reapply to inspect dark + mobile DS.
    await panel.locator('#nrBackdateEnabled').check();
    await panel.locator('#nrBackdateDate').fill('2026-10-09');
    await panel.locator('#nrBackdateTime').fill('10:15');
    await panel.locator('#nrBackdateReason').fill('Requested display-date adjustment for advertorial');
    await panel.locator('#nrBackdateApply').click();
    await page.evaluate(()=>{document.documentElement.setAttribute('data-theme','dark');});
    await page.waitForTimeout(180);
    await page.screenshot({path:'artifacts/advertorial-backdate-desktop-dark.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'artifacts/advertorial-backdate-mobile.png',fullPage:true});
    const overflow=await panel.evaluate(el=>{const rect=el.getBoundingClientRect();return {width:rect.width,scrollWidth:el.scrollWidth}});
    assert(overflow.scrollWidth<=Math.ceil(overflow.width)+2,'Mobile control must not have horizontal overflow: '+JSON.stringify(overflow));
    assert(errors.length===0,'Browser errors: '+errors.slice(0,8).join(' | '));
    console.log('PASS: Advertorial backdate UX, immutable original/modified/schedule, mandatory reason, local history, review preview, reload, Dark Mode and mobile');
  }finally{await browser.close();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
