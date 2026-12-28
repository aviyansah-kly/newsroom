const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_BIN || undefined,
    args: ['--no-sandbox']
  });
  const url = process.env.ARTICLES_URL || 'http://127.0.0.1:8765/articles.html';
  const errors = [];
  try {
    for (const width of [1440, 1024, 390, 320]) {
      const page = await browser.newPage({viewport:{width,height:900}, isMobile:width<500, hasTouch:width<500});
      if(process.env.LUCIDE_TEST_ASSET) await page.route('https://unpkg.com/lucide@latest',route=>route.fulfill({path:process.env.LUCIDE_TEST_ASSET,contentType:'application/javascript'}));
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url, {waitUntil:'domcontentloaded'});
      const list = page.locator('#articleList');
      const all = page.locator('[data-scope=all]');
      const mine = page.locator('[data-scope=mine]');
      assert.equal(await page.locator('.article-tab').count(), 2);
      await mine.click();
      assert.equal(await mine.getAttribute('aria-pressed'),'true');
      for (const title of ['Draft Gempa', 'Sambal Matah', 'Kenali Nutrisi', '15 Langkah Lebih Sehat'])
        assert(await list.locator('.article-row:visible').filter({hasText:title}).count(),title);
      assert.equal(await list.locator('.article-row:visible').filter({hasText:'Draft KIRA'}).count(),0);
      await all.click();
      assert.equal(await list.locator('input[type=checkbox]').count(),0);
      assert.equal(await list.locator('.article-setting-chip[title^=Iklan]').count(),0);
      const search=page.locator('#articleSearch');
      await search.fill('Kesehatan Kulit');
      assert.equal(await list.locator('.article-row:visible').count(),1);
      await search.fill('Mohamad Teguh');
      assert.equal(await list.locator('.article-row:visible').count(),1);
      await search.fill('Lifestyle');
      assert.equal(await list.locator('.article-row:visible').count(),0);
      await search.fill('');
      await page.locator('#filterBtn').click();
      const filterBtn = page.locator('#filterBtn');
      const filterPanel = page.locator('#filterPanel');
      await page.locator('#statusFilter').selectOption('draft');
      await page.locator('#applyFilters').click();
      assert.equal(await list.locator('.article-row:visible').count(),9);
      await filterBtn.click();
      await page.locator('#resetFilters').click();
      assert.equal(await list.locator('.article-row:visible').count(),16);
      assert(await filterPanel.isVisible());
      await filterBtn.click();
      assert.equal(await filterPanel.isVisible(),false);
      await filterBtn.click();
      await page.locator('#statusFilter').selectOption('published');
      await page.locator('#applyFilters').click();
      const visible=list.locator('.article-row:visible');
      assert((await visible.count())>0);
      assert((await visible.evaluateAll(rows=>rows.every(r=>r.dataset.status==='published'))));
      assert.equal(await list.locator('.article-row:not([data-status=published]) .article-distribute-btn').count(),0);
      const row=visible.first();
      if(width>900) await row.getByRole('button',{name:'Distribute',exact:true}).click();
      else {
        await row.locator('.article-more-btn').click();
        await row.getByRole('button',{name:'Distribute',exact:true}).click();
      }
      const dialog=page.getByRole('dialog',{name:'Distribute article'});
      await dialog.waitFor();
      await dialog.getByRole('button',{name:'Konfirmasi'}).click();
      assert(await dialog.isVisible());
      await dialog.locator('select').selectOption('Homepage');
      await dialog.getByRole('button',{name:'Konfirmasi'}).click();
      assert.equal(await dialog.isVisible(),false);
      assert.match(await page.locator('#articleActionFeedback').innerText(),/Tidak ada artikel yang dikirim/);
      await row.locator('.article-preview-btn').click();
      await page.getByRole('button',{name:'Mobile',exact:true}).waitFor();
      await page.getByRole('button',{name:'Mobile',exact:true}).click();
      await page.keyboard.press('Escape');
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
      assert(overflow<=1,'Horizontal overflow: '+width+' / '+overflow);
      assert.deepEqual(errors,[]);
      console.log('PASS', width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
