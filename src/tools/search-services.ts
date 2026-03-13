import { Page } from "playwright";
import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";

export interface SearchServicesParams {
  service_type: string;
  location?: string;
  zip_code?: string;
  date?: string;
  num_people?: number;
}

export interface ServiceProvider {
  id: string;
  name: string;
  url: string;
  rating: number | null;
  reviewCount: number | null;
  description: string;
  priceRange: string | null;
  verified: boolean;
  responseTime: string | null;
  hireCount: number | null;
  location: string | null;
  profileImageUrl: string | null;
}

export interface SearchResult {
  query: string;
  location: string;
  providers: ServiceProvider[];
  totalFound: number;
}

export async function searchServices(
  params: SearchServicesParams
): Promise<SearchResult> {
  const manager = getBrowserManager();
  await manager.init();
  const page = await manager.getPage();
  const context = manager.getContext()!;

  // Try to load existing session
  const sessionLoaded = await loadSession(page, context);

  // Build search URL
  const locationQuery = params.zip_code || params.location || "";
  const encodedService = encodeURIComponent(params.service_type);
  const encodedLocation = encodeURIComponent(locationQuery);

  // Navigate to Thumbtack search
  const searchUrl = `https://www.thumbtack.com/search/${encodedService}/cost`;
  await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 30000 });

  // Wait for page to load and check if we need to fill in location
  await page.waitForTimeout(2000);

  // Handle location input if present
  try {
    const locationInput = await page.$(
      'input[placeholder*="ZIP"], input[placeholder*="zip"], input[name="zipCode"], input[data-test="location-input"]'
    );
    if (locationInput && locationQuery) {
      await locationInput.click({ clickCount: 3 });
      await locationInput.fill(locationQuery);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(2000);
    }
  } catch {
    // Location input may not be present on all search pages
  }

  // Also try the main search form approach
  try {
    const serviceInput = await page.$(
      'input[placeholder*="service"], input[name="service"], input[data-test="service-input"]'
    );
    if (serviceInput) {
      await serviceInput.click({ clickCount: 3 });
      await serviceInput.fill(params.service_type);
    }

    const zipInput = await page.$(
      'input[placeholder*="ZIP"], input[placeholder*="zip code"], input[name="zipCode"]'
    );
    if (zipInput && locationQuery) {
      await zipInput.click({ clickCount: 3 });
      await zipInput.fill(locationQuery);
    }

    const searchBtn = await page.$(
      'button[type="submit"], button[data-test="search-button"]'
    );
    if (searchBtn && serviceInput) {
      await searchBtn.click();
      await page.waitForTimeout(3000);
    }
  } catch {
    // Search form approach failed, continue with what we have
  }

  // Wait for results to load
  await page.waitForTimeout(3000);

  // Extract provider data from the page
  const providers = await page.evaluate(() => {
    const results: ServiceProvider[] = [];

    // Look for provider cards - Thumbtack uses various selectors
    const cardSelectors = [
      '[data-test="provider-card"]',
      '[class*="ProviderCard"]',
      '[class*="provider-card"]',
      "article[class*='Card']",
      '[data-testid="pro-card"]',
      ".Grid__Item",
    ];

    let cards: NodeListOf<Element> | Element[] = [] as unknown as NodeListOf<Element>;
    for (const selector of cardSelectors) {
      const found = document.querySelectorAll(selector);
      if (found.length > 0) {
        cards = found;
        break;
      }
    }

    cards.forEach((card) => {
      try {
        // Extract name
        const nameEl = card.querySelector(
          'h3, h2, [data-test="pro-name"], [class*="name"], a[href*="/ca/"]'
        );
        const name = nameEl?.textContent?.trim() || "";

        // Extract URL
        const linkEl = card.querySelector('a[href*="/ca/"], a[href*="/pro/"]') as HTMLAnchorElement | null;
        const url = linkEl?.href || "";

        // Extract ID from URL
        const idMatch = url.match(/\/(\d+)\/?$/);
        const id = idMatch ? idMatch[1] : Math.random().toString(36).substr(2, 9);

        // Extract rating
        const ratingEl = card.querySelector(
          '[class*="rating"], [aria-label*="star"], [data-test="rating"]'
        );
        const ratingText = ratingEl?.getAttribute("aria-label") || ratingEl?.textContent || "";
        const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
        const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;

        // Extract review count
        const reviewEl = card.querySelector('[class*="review"], [data-test="review-count"]');
        const reviewText = reviewEl?.textContent || "";
        const reviewMatch = reviewText.match(/(\d+)/);
        const reviewCount = reviewMatch ? parseInt(reviewMatch[1]) : null;

        // Extract description/summary
        const descEl = card.querySelector(
          '[class*="description"], [class*="summary"], p'
        );
        const description = descEl?.textContent?.trim() || "";

        // Extract price range
        const priceEl = card.querySelector(
          '[class*="price"], [data-test="price-range"]'
        );
        const priceRange = priceEl?.textContent?.trim() || null;

        // Check verified badge
        const verifiedEl = card.querySelector(
          '[class*="verified"], [data-test="verified-badge"], [aria-label*="verified"]'
        );
        const verified = !!verifiedEl;

        // Extract response time
        const responseEl = card.querySelector(
          '[class*="response"], [data-test="response-time"]'
        );
        const responseTime = responseEl?.textContent?.trim() || null;

        // Extract hire count
        const hireEl = card.querySelector(
          '[class*="hire"], [data-test="hire-count"]'
        );
        const hireText = hireEl?.textContent || "";
        const hireMatch = hireText.match(/(\d+)/);
        const hireCount = hireMatch ? parseInt(hireMatch[1]) : null;

        // Extract location
        const locationEl = card.querySelector(
          '[class*="location"], [data-test="location"]'
        );
        const location = locationEl?.textContent?.trim() || null;

        // Extract profile image
        const imgEl = card.querySelector("img") as HTMLImageElement | null;
        const profileImageUrl = imgEl?.src || null;

        if (name || url) {
          results.push({
            id,
            name,
            url,
            rating,
            reviewCount,
            description,
            priceRange,
            verified,
            responseTime,
            hireCount,
            location,
            profileImageUrl,
          });
        }
      } catch {
        // Skip malformed cards
      }
    });

    return results;
  }) as ServiceProvider[];

  // Save session after successful navigation
  if (sessionLoaded || providers.length > 0) {
    await saveSession(page, context).catch(() => {});
  }

  return {
    query: params.service_type,
    location: locationQuery,
    providers: providers.slice(0, 20), // Limit to top 20 results
    totalFound: providers.length,
  };
}
