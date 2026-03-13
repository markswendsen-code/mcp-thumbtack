import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";

export interface GetProviderParams {
  provider_id?: string;
  provider_url?: string;
}

export interface Review {
  author: string;
  rating: number;
  date: string;
  text: string;
  serviceType: string | null;
}

export interface ProviderDetails {
  id: string;
  name: string;
  url: string;
  profileImageUrl: string | null;
  coverImageUrl: string | null;
  rating: number | null;
  reviewCount: number | null;
  description: string;
  location: string | null;
  yearsInBusiness: number | null;
  employees: string | null;
  verified: boolean;
  backgroundChecked: boolean;
  licenseInfo: string | null;
  insuranceInfo: string | null;
  services: string[];
  specialties: string[];
  hireCount: number | null;
  responseTime: string | null;
  priceRange: string | null;
  reviews: Review[];
  contact: {
    phone: string | null;
    website: string | null;
  };
  socialLinks: Record<string, string>;
}

export async function getProvider(
  params: GetProviderParams
): Promise<ProviderDetails> {
  if (!params.provider_id && !params.provider_url) {
    throw new Error("Either provider_id or provider_url must be provided");
  }

  const manager = getBrowserManager();
  await manager.init();
  const page = await manager.getPage();
  const context = manager.getContext()!;

  await loadSession(page, context);

  // Build provider URL
  let providerUrl = params.provider_url;
  if (!providerUrl && params.provider_id) {
    providerUrl = `https://www.thumbtack.com/pro/${params.provider_id}`;
  }

  await page.goto(providerUrl!, {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });
  await page.waitForTimeout(3000);

  // Extract provider details from the page
  const details = await page.evaluate((): Omit<ProviderDetails, "id" | "url"> => {
    // Helper to safely query text content
    const getText = (selector: string): string => {
      const el = document.querySelector(selector);
      return el?.textContent?.trim() || "";
    };

    const getAttr = (selector: string, attr: string): string | null => {
      const el = document.querySelector(selector) as HTMLElement | null;
      return el?.getAttribute(attr) || null;
    };

    // Name
    const name =
      getText("h1") ||
      getText('[data-test="pro-name"]') ||
      getText('[class*="BusinessName"]') ||
      "";

    // Profile image
    const profileImageUrl =
      getAttr('img[data-test="profile-image"]', "src") ||
      getAttr('[class*="ProfileImage"] img', "src") ||
      getAttr(".profile-image img", "src") ||
      null;

    // Cover/header image
    const coverImageUrl =
      getAttr('[class*="CoverImage"] img', "src") ||
      getAttr('[class*="hero"] img', "src") ||
      null;

    // Rating
    const ratingEl = document.querySelector(
      '[aria-label*="star"], [data-test="rating-score"], [class*="RatingScore"]'
    );
    const ratingText = ratingEl?.getAttribute("aria-label") || ratingEl?.textContent || "";
    const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
    const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;

    // Review count
    const reviewCountEl = document.querySelector(
      '[data-test="review-count"], [class*="ReviewCount"]'
    );
    const reviewCountText = reviewCountEl?.textContent || "";
    const reviewCountMatch = reviewCountText.match(/(\d+)/);
    const reviewCount = reviewCountMatch ? parseInt(reviewCountMatch[1]) : null;

    // Description/intro
    const description =
      getText('[data-test="intro-text"]') ||
      getText('[class*="Introduction"]') ||
      getText('[class*="Bio"]') ||
      getText(".introduction") ||
      "";

    // Location
    const location =
      getText('[data-test="location"]') ||
      getText('[class*="Location"]') ||
      getText('[class*="ServiceArea"]') ||
      null;

    // Years in business
    const yearsEl = document.querySelector(
      '[data-test="years-in-business"], [class*="YearsInBusiness"]'
    );
    const yearsText = yearsEl?.textContent || "";
    const yearsMatch = yearsText.match(/(\d+)/);
    const yearsInBusiness = yearsMatch ? parseInt(yearsMatch[1]) : null;

    // Employees
    const employees =
      getText('[data-test="employees"]') ||
      getText('[class*="Employees"]') ||
      null;

    // Verification badges
    const verified = !!document.querySelector(
      '[data-test="verified-badge"], [aria-label*="verified"], [class*="Verified"]'
    );
    const backgroundChecked = !!document.querySelector(
      '[data-test="background-check"], [aria-label*="background"], [class*="BackgroundCheck"]'
    );

    // License info
    const licenseInfo =
      getText('[data-test="license"]') ||
      getText('[class*="License"]') ||
      null;

    // Insurance info
    const insuranceInfo =
      getText('[data-test="insurance"]') ||
      getText('[class*="Insurance"]') ||
      null;

    // Services offered
    const serviceEls = document.querySelectorAll(
      '[data-test="service-item"], [class*="ServiceItem"], [class*="service-tag"]'
    );
    const services: string[] = [];
    serviceEls.forEach((el) => {
      const text = el.textContent?.trim();
      if (text) services.push(text);
    });

    // Specialties
    const specialtyEls = document.querySelectorAll(
      '[data-test="specialty"], [class*="Specialty"]'
    );
    const specialties: string[] = [];
    specialtyEls.forEach((el) => {
      const text = el.textContent?.trim();
      if (text) specialties.push(text);
    });

    // Hire count
    const hireEl = document.querySelector(
      '[data-test="hire-count"], [class*="HireCount"]'
    );
    const hireText = hireEl?.textContent || "";
    const hireMatch = hireText.match(/(\d+)/);
    const hireCount = hireMatch ? parseInt(hireMatch[1]) : null;

    // Response time
    const responseTime =
      getText('[data-test="response-time"]') ||
      getText('[class*="ResponseTime"]') ||
      null;

    // Price range
    const priceRange =
      getText('[data-test="price-range"]') ||
      getText('[class*="PriceRange"]') ||
      null;

    // Extract reviews
    const reviews: Review[] = [];
    const reviewEls = document.querySelectorAll(
      '[data-test="review"], [class*="ReviewItem"], [class*="review-card"]'
    );

    reviewEls.forEach((reviewEl) => {
      const author =
        reviewEl.querySelector('[class*="author"], [data-test="reviewer-name"]')?.textContent?.trim() || "Anonymous";

      const reviewRatingEl = reviewEl.querySelector('[aria-label*="star"], [class*="rating"]');
      const reviewRatingText = reviewRatingEl?.getAttribute("aria-label") || reviewRatingEl?.textContent || "";
      const reviewRatingMatch = reviewRatingText.match(/(\d+\.?\d*)/);
      const reviewRating = reviewRatingMatch ? parseFloat(reviewRatingMatch[1]) : 5;

      const date =
        reviewEl.querySelector('[class*="date"], time')?.textContent?.trim() || "";

      const text =
        reviewEl.querySelector('[class*="body"], [data-test="review-text"], p')?.textContent?.trim() || "";

      const serviceType =
        reviewEl.querySelector('[class*="service"], [data-test="service-type"]')?.textContent?.trim() || null;

      if (author || text) {
        reviews.push({ author, rating: reviewRating, date, text, serviceType });
      }
    });

    // Contact info
    const phoneEl = document.querySelector(
      'a[href^="tel:"], [data-test="phone-number"]'
    ) as HTMLAnchorElement | null;
    const phone = phoneEl?.href?.replace("tel:", "") || phoneEl?.textContent?.trim() || null;

    const websiteEl = document.querySelector(
      '[data-test="website-link"], a[data-test="external-link"]'
    ) as HTMLAnchorElement | null;
    const website = websiteEl?.href || null;

    // Social links
    const socialLinks: Record<string, string> = {};
    const socialSelectors: Record<string, string> = {
      facebook: 'a[href*="facebook.com"]',
      instagram: 'a[href*="instagram.com"]',
      twitter: 'a[href*="twitter.com"]',
      linkedin: 'a[href*="linkedin.com"]',
      yelp: 'a[href*="yelp.com"]',
    };

    for (const [platform, selector] of Object.entries(socialSelectors)) {
      const el = document.querySelector(selector) as HTMLAnchorElement | null;
      if (el?.href) {
        socialLinks[platform] = el.href;
      }
    }

    return {
      name,
      profileImageUrl,
      coverImageUrl,
      rating,
      reviewCount,
      description,
      location: location || null,
      yearsInBusiness,
      employees: employees || null,
      verified,
      backgroundChecked,
      licenseInfo: licenseInfo || null,
      insuranceInfo: insuranceInfo || null,
      services,
      specialties,
      hireCount,
      responseTime: responseTime || null,
      priceRange: priceRange || null,
      reviews: reviews.slice(0, 10),
      contact: { phone, website },
      socialLinks,
    };
  });

  // Extract ID from URL
  const urlMatch = page.url().match(/\/(\d+)\/?(?:\?.*)?$/);
  const id = urlMatch ? urlMatch[1] : params.provider_id || "";

  await saveSession(page, context).catch(() => {});

  return {
    id,
    url: page.url(),
    ...details,
  };
}
