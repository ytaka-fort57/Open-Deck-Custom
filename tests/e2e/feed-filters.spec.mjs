import { test, expect } from "./fixtures/extension-context.mjs";
import { goldenStorageItems } from "./fixtures/storage-fixtures.mjs";
import { frameForSection, openDeck, sectionIdForType } from "./fixtures/deck.mjs";

test("short-post filter hides a three-signal post and keeps a normal post visible", async ({ extensionSession }) => {
    const { context, storage, blockedRequests, errors } = extensionSession;
    const page = await openDeck(context, storage, goldenStorageItems());
    const homeFrame = frameForSection(page, await sectionIdForType(page, "home"));
    const filteredPost = homeFrame.locator("#opd_fixture_short_filtered");

    await expect(filteredPost).toHaveCount(1);
    await expect(filteredPost).toHaveClass(/opd_custom_short_post_filter_hidden/);
    await expect(filteredPost).toBeHidden();
    await expect(homeFrame.locator("#opd_fixture_short_visible")).toBeVisible();

    expect(blockedRequests, "fixture外network request").toEqual([]);
    expect(errors, "console/page errors").toEqual([]);
});

test("list reply filter hides replies to the current profile and keeps other replies visible", async ({ extensionSession }) => {
    const { context, storage, blockedRequests, errors } = extensionSession;
    const page = await openDeck(context, storage, goldenStorageItems());
    const listFrame = frameForSection(page, await sectionIdForType(page, "explore"));
    const filteredReply = listFrame.locator("#opd_fixture_reply_filtered");

    await expect(filteredReply).toHaveCount(1);
    await expect(filteredReply).toHaveClass(/opd_custom_reply_to_current_user/);
    await expect(filteredReply).toBeHidden();
    await expect(listFrame.locator("#opd_fixture_reply_visible")).toBeVisible();

    expect(blockedRequests, "fixture外network request").toEqual([]);
    expect(errors, "console/page errors").toEqual([]);
});

test("x-web text and media filters collapse only the unwanted virtual posts", async ({ extensionSession }) => {
    const { context, storage } = extensionSession;
    const page = await openDeck(context, storage, goldenStorageItems());
    const sectionId = await sectionIdForType(page, "home");
    const frame = frameForSection(page, sectionId);
    await frame.locator("main").evaluate((main) => {
        main.insertAdjacentHTML("beforeend", `
            <ul>
                <li data-index="0"><article data-href="/text">Text post</article></li>
                <li data-index="1"><article data-href="/media"><a data-engagement-action="media">Photo post</a></article></li>
                <li data-index="2">Loading indicator</li>
            </ul>
            <div><nav data-bottom-bar>Bottom navigation</nav></div>
        `);
    });
    const textPost = frame.locator('[data-href="/text"]');
    const mediaPost = frame.locator('[data-href="/media"]');
    const banner = frame.locator("nav[data-bottom-bar]");
    await expect(textPost).toBeVisible();
    await expect(mediaPost).toBeHidden();
    await expect(frame.locator('[data-index="2"]')).toBeVisible();
    await expect(banner).toBeVisible();

    const column = page.locator(`#${sectionId}`);
    await column.locator(".dsp_column_settings_btn").click();
    await column.locator(".opd_tw_view_mode").selectOption("2");
    await expect(textPost).toBeHidden();
    await expect(mediaPost).toBeVisible();
    await column.locator(".dsp_column_settings_panel_close_btn").click();
    await column.locator(".opd_banner").uncheck();
    await expect(banner).toBeHidden();
});
