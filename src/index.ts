
import { launchBrowser } from './browser';
import { groups } from './groups';
import { posts } from './posts';
import { getImages } from './images';
import { randomDelay, randomItem } from './random';

import {
  hasPendingPost,
  hasMyLastPost,
} from './group-check';

import {
  openComposer,
  fillPostText,
  attachPostImage,
  publishPost,
} from './composer';

async function main() {
  const browser = await launchBrowser();

  try {
    const page = await browser.newPage();

    await page.goto('https://www.facebook.com/', {
      waitUntil: 'domcontentloaded',
    });

    console.log('\n⏸ Залогіньтесь у Facebook у вікні браузера.');
    console.log('Очікую 60 секунд...');

    await page.waitForTimeout(60_000);

    console.log('▶️ Продовжую виконання скрипта...\n');

    const images = getImages();

    if (images.length === 0) {
      throw new Error('No images found in data/images');
    }

    if (posts.length === 0) {
      throw new Error('No posts found in posts.ts');
    }

    if (groups.length === 0) {
      throw new Error('No groups found in groups.ts');
    }

    console.log(`Found ${groups.length} groups.`);
    console.log(`Found ${posts.length} posts.`);
    console.log(`Found ${images.length} images.`);

    const usedImages = new Set<string>();

    for (const [index, groupUrl] of groups.entries()) {
      console.log('\n----------------------------------------');
      console.log(`[${index + 1}/${groups.length}] Opening group:`);
      console.log(groupUrl);
      console.log('----------------------------------------');

      try {
        await page.goto(groupUrl, {
          waitUntil: 'domcontentloaded',
        });

        console.log('Page loaded.');
        console.log('Waiting 10 seconds...');

        await page.waitForTimeout(10_000);

        // 1. Перевіряємо дописи на модерації
        const pendingPost = await hasPendingPost(page);

        if (pendingPost) {
          console.log(
            '⚠️ Pending post found: "Очікує схвалення адміністратора"'
          );
          console.log('Skipping group.');

          continue;
        }

        console.log('✅ No pending post found.');

        // 2. Перевіряємо автора останнього допису
        const myLastPost = await hasMyLastPost(page);

        if (myLastPost) {
          console.log(
            '⏭️ Your post is already the latest in this group.'
          );
          console.log('Skipping group.');

          continue;
        }

        console.log('✅ Latest post belongs to another user.');
        console.log('Group is ready.');

        // 3. Вибираємо випадковий текст
        const postText = randomItem(posts);

        // 4. Вибираємо невикористане зображення
        let availableImages = images.filter(
          (image) => !usedImages.has(image)
        );

        if (availableImages.length === 0) {
          console.log(
            'All images have been used. Resetting image pool.'
          );

          usedImages.clear();
          availableImages = [...images];
        }

        const image = randomItem(availableImages);
        usedImages.add(image);

        console.log('\n## Selected post:\n');
        console.log(postText);

        console.log('\n## Selected image:');
        console.log(image);

        // 5. Відкриваємо редактор допису
        const composerOpened = await openComposer(page);

        if (!composerOpened) {
          console.log('❌ Composer was not found. Skipping group.');
          continue;
        }

        console.log('✅ Composer opened.');

        // 6. Додаємо текст
        const textInserted = await fillPostText(page, postText);

        if (!textInserted) {
          console.log('❌ Could not insert post text.');
          await page.keyboard.press('Escape');
          continue;
        }

        console.log('✅ Text successfully inserted.');

        // 7. Додаємо зображення
        const imageAttached = await attachPostImage(page, image);

        if (!imageAttached) {
          console.log('❌ Could not attach post image.');
          await page.keyboard.press('Escape');
          continue;
        }

        console.log('✅ Image successfully attached.');

        // 8. Публікуємо допис
        const published = await publishPost(page);

        if (!published) {
          console.log('❌ Could not publish post.');
          await page.keyboard.press('Escape');
          continue;
        }

        console.log('✅ Post published successfully.');

        // 9. Чекаємо завершення обробки
        await page.waitForTimeout(5_000);

        console.log('Post processing finished.');

        await page.keyboard.press('Escape');
        await page.waitForTimeout(1_000);

        // 10. Пауза перед наступною групою
        if (index < groups.length - 1) {
          const delay = randomDelay(30_000, 50_000);

          console.log(
            `Waiting ${Math.round(delay / 1000)} seconds before next group...`
          );

          await page.waitForTimeout(delay);
        }
      } catch (error) {
        console.error('\n❌ Error processing group:');
        console.error(groupUrl);
        console.error(error);

        continue;
      }
    }

    console.log('\n========================================');
    console.log('All groups processed.');
    console.log('========================================');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('\nFatal error:');
  console.error(error);
});
