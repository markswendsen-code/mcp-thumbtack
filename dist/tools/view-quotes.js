import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";
export async function viewQuotes(params) {
    const manager = getBrowserManager();
    await manager.init();
    const page = await manager.getPage();
    const context = manager.getContext();
    const sessionLoaded = await loadSession(page, context);
    // Navigate to inbox/quotes section
    await page.goto("https://www.thumbtack.com/inbox", {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    });
    await page.waitForTimeout(3000);
    // Check if redirected to login
    const currentUrl = page.url();
    const requiresLogin = currentUrl.includes("/login") ||
        currentUrl.includes("/signup") ||
        (!sessionLoaded && currentUrl.includes("thumbtack.com/login"));
    if (requiresLogin) {
        return {
            quotes: [],
            totalCount: 0,
            requiresLogin: true,
            message: "Authentication required. Please log in to Thumbtack first. Visit https://www.thumbtack.com/login to sign in.",
        };
    }
    // Apply status filter if provided
    if (params.status && params.status !== "all") {
        const filterMap = {
            pending: "pending",
            active: "active",
            completed: "completed",
            archived: "archived",
        };
        const filterValue = filterMap[params.status];
        if (filterValue) {
            try {
                // Look for filter tabs/buttons
                const filterSelectors = [
                    `[data-test="filter-${filterValue}"]`,
                    `button:has-text("${filterValue}")`,
                    `a:has-text("${filterValue}")`,
                    `[role="tab"]:has-text("${filterValue}")`,
                ];
                for (const selector of filterSelectors) {
                    try {
                        const btn = await page.$(selector);
                        if (btn) {
                            await btn.click();
                            await page.waitForTimeout(1500);
                            break;
                        }
                    }
                    catch {
                        continue;
                    }
                }
            }
            catch {
                // Filter may not be available
            }
        }
    }
    // Extract quotes from the page
    const quotes = await page.evaluate(() => {
        const results = [];
        // Look for quote/message cards in the inbox
        const cardSelectors = [
            '[data-test="inbox-item"]',
            '[data-test="quote-card"]',
            '[class*="InboxItem"]',
            '[class*="QuoteCard"]',
            '[class*="MessageThread"]',
            '[class*="ConversationItem"]',
        ];
        let cards = [];
        for (const selector of cardSelectors) {
            const found = document.querySelectorAll(selector);
            if (found.length > 0) {
                cards = found;
                break;
            }
        }
        cards.forEach((card) => {
            try {
                // Extract provider name
                const providerNameEl = card.querySelector('[class*="ProviderName"], [data-test="pro-name"], h3, h2');
                const providerName = providerNameEl?.textContent?.trim() || "Unknown Provider";
                // Extract provider URL
                const linkEl = card.querySelector('a[href*="/ca/"], a[href*="/pro/"]');
                const providerUrl = linkEl?.href || null;
                // Extract quote ID from URL or data attribute
                const idEl = card.querySelector("[data-quote-id], [data-id]");
                const idFromData = idEl?.getAttribute("data-quote-id") || idEl?.getAttribute("data-id");
                const idFromUrl = linkEl?.href?.match(/\/(\d+)\/?/)?.[1];
                const id = idFromData || idFromUrl || Math.random().toString(36).substr(2, 9);
                // Extract service type
                const serviceTypeEl = card.querySelector('[class*="ServiceType"], [data-test="service-type"], [class*="Category"]');
                const serviceType = serviceTypeEl?.textContent?.trim() || "Service";
                // Extract status
                const statusEl = card.querySelector('[class*="Status"], [data-test="status"], [class*="badge"]');
                const status = statusEl?.textContent?.trim() || "unknown";
                // Extract price
                const priceEl = card.querySelector('[class*="Price"], [data-test="price"], [class*="amount"]');
                const price = priceEl?.textContent?.trim() || null;
                // Extract message preview
                const messageEl = card.querySelector('[class*="Preview"], [class*="Snippet"], [data-test="message-preview"], p');
                const message = messageEl?.textContent?.trim() || null;
                // Extract date
                const dateEl = card.querySelector('time, [class*="Date"], [data-test="date"]');
                const date = dateEl?.getAttribute("datetime") || dateEl?.textContent?.trim() || null;
                // Extract expiry
                const expiresEl = card.querySelector('[class*="Expires"], [data-test="expires"]');
                const expiresAt = expiresEl?.textContent?.trim() || null;
                // Provider rating
                const ratingEl = card.querySelector('[aria-label*="star"], [class*="Rating"]');
                const ratingText = ratingEl?.getAttribute("aria-label") || ratingEl?.textContent || "";
                const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
                const providerRating = ratingMatch ? parseFloat(ratingMatch[1]) : null;
                // Provider review count
                const reviewEl = card.querySelector('[class*="ReviewCount"]');
                const reviewText = reviewEl?.textContent || "";
                const reviewMatch = reviewText.match(/(\d+)/);
                const providerReviewCount = reviewMatch ? parseInt(reviewMatch[1]) : null;
                // Provider image
                const imgEl = card.querySelector("img");
                const providerImageUrl = imgEl?.src || null;
                // Check if unread
                const unread = card.classList.contains("unread") ||
                    !!card.querySelector('[class*="unread"], [class*="Unread"]');
                results.push({
                    id,
                    providerName,
                    providerUrl,
                    serviceType,
                    status,
                    price,
                    message,
                    date,
                    expiresAt,
                    providerRating,
                    providerReviewCount,
                    providerImageUrl,
                    unread,
                });
            }
            catch {
                // Skip malformed cards
            }
        });
        return results;
    });
    await saveSession(page, context).catch(() => { });
    return {
        quotes,
        totalCount: quotes.length,
        requiresLogin: false,
        message: quotes.length > 0
            ? `Found ${quotes.length} quote(s) in your inbox.`
            : "No quotes found in your inbox for the specified filter.",
    };
}
