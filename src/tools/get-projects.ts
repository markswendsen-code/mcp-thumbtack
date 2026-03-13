import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";

export interface GetProjectsParams {
  status?: "active" | "completed" | "all";
}

export interface Project {
  id: string;
  title: string;
  providerName: string;
  providerUrl: string | null;
  providerImageUrl: string | null;
  serviceType: string;
  status: string;
  startDate: string | null;
  completedDate: string | null;
  price: string | null;
  location: string | null;
  description: string | null;
  hasReview: boolean;
  rating: number | null;
  projectUrl: string | null;
}

export interface GetProjectsResult {
  projects: Project[];
  totalCount: number;
  requiresLogin: boolean;
  message: string;
}

export async function getProjects(
  params: GetProjectsParams
): Promise<GetProjectsResult> {
  const manager = getBrowserManager();
  await manager.init();
  const page = await manager.getPage();
  const context = manager.getContext()!;

  const sessionLoaded = await loadSession(page, context);

  // Navigate to projects page
  await page.goto("https://www.thumbtack.com/projects", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });
  await page.waitForTimeout(3000);

  // Check if redirected to login
  const currentUrl = page.url();
  const requiresLogin =
    currentUrl.includes("/login") ||
    currentUrl.includes("/signup") ||
    !sessionLoaded;

  if (requiresLogin) {
    // Also check page content for auth wall
    const hasAuthWall = await page.evaluate(() => {
      return (
        !!document.querySelector('[class*="AuthWall"], [class*="LoginWall"]') ||
        window.location.href.includes("/login")
      );
    });

    if (hasAuthWall) {
      return {
        projects: [],
        totalCount: 0,
        requiresLogin: true,
        message: "Authentication required. Please log in to Thumbtack first. Visit https://www.thumbtack.com/login to sign in.",
      };
    }
  }

  // Apply status filter if provided
  if (params.status && params.status !== "all") {
    try {
      const filterMap: Record<string, string[]> = {
        active: ["Active", "In Progress", "active"],
        completed: ["Completed", "Done", "completed"],
      };

      const filterTexts = filterMap[params.status] || [];
      for (const filterText of filterTexts) {
        try {
          const btn = await page.$(`button:has-text("${filterText}"), [role="tab"]:has-text("${filterText}")`);
          if (btn) {
            await btn.click();
            await page.waitForTimeout(1500);
            break;
          }
        } catch {
          continue;
        }
      }
    } catch {
      // Filter may not be available
    }
  }

  // Extract projects from the page
  const projects = await page.evaluate((): Project[] => {
    const results: Project[] = [];

    // Look for project cards
    const cardSelectors = [
      '[data-test="project-card"]',
      '[class*="ProjectCard"]',
      '[class*="ProjectItem"]',
      '[class*="project-card"]',
      "article[class*='Project']",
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
        // Extract project title
        const titleEl = card.querySelector(
          '[data-test="project-title"], [class*="ProjectTitle"], h3, h2'
        );
        const title = titleEl?.textContent?.trim() || "Untitled Project";

        // Extract provider name
        const providerNameEl = card.querySelector(
          '[data-test="pro-name"], [class*="ProviderName"]'
        );
        const providerName = providerNameEl?.textContent?.trim() || "Unknown Provider";

        // Extract provider URL
        const linkEl = card.querySelector(
          'a[href*="/ca/"], a[href*="/pro/"]'
        ) as HTMLAnchorElement | null;
        const providerUrl = linkEl?.href || null;

        // Extract project URL
        const projectLinkEl = card.querySelector(
          'a[href*="/projects/"]'
        ) as HTMLAnchorElement | null;
        const projectUrl = projectLinkEl?.href || null;

        // Extract project ID
        const idFromData = card.getAttribute("data-project-id") || card.getAttribute("data-id");
        const idFromUrl = projectUrl?.match(/\/projects\/(\w+)/)?.[1];
        const id = idFromData || idFromUrl || Math.random().toString(36).substr(2, 9);

        // Extract service type
        const serviceTypeEl = card.querySelector(
          '[data-test="service-type"], [class*="ServiceType"], [class*="Category"]'
        );
        const serviceType = serviceTypeEl?.textContent?.trim() || "Service";

        // Extract status
        const statusEl = card.querySelector(
          '[data-test="status"], [class*="Status"], [class*="badge"]'
        );
        const status = statusEl?.textContent?.trim() || "active";

        // Extract dates
        const startDateEl = card.querySelector(
          '[data-test="start-date"], [class*="StartDate"], time'
        );
        const startDate = startDateEl?.getAttribute("datetime") || startDateEl?.textContent?.trim() || null;

        const completedDateEl = card.querySelector(
          '[data-test="completed-date"], [class*="CompletedDate"]'
        );
        const completedDate = completedDateEl?.getAttribute("datetime") || completedDateEl?.textContent?.trim() || null;

        // Extract price
        const priceEl = card.querySelector(
          '[data-test="price"], [class*="Price"], [class*="Amount"]'
        );
        const price = priceEl?.textContent?.trim() || null;

        // Extract location
        const locationEl = card.querySelector(
          '[data-test="location"], [class*="Location"]'
        );
        const location = locationEl?.textContent?.trim() || null;

        // Extract description
        const descEl = card.querySelector(
          '[data-test="description"], [class*="Description"], p'
        );
        const description = descEl?.textContent?.trim() || null;

        // Check if has review
        const reviewEl = card.querySelector(
          '[data-test="review-badge"], [class*="ReviewBadge"], [class*="Reviewed"]'
        );
        const hasReview = !!reviewEl;

        // Extract rating if reviewed
        const ratingEl = card.querySelector('[aria-label*="star"], [class*="Rating"]');
        const ratingText = ratingEl?.getAttribute("aria-label") || ratingEl?.textContent || "";
        const ratingMatch = ratingText.match(/(\d+\.?\d*)/);
        const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;

        // Provider image
        const imgEl = card.querySelector("img") as HTMLImageElement | null;
        const providerImageUrl = imgEl?.src || null;

        results.push({
          id,
          title,
          providerName,
          providerUrl,
          providerImageUrl,
          serviceType,
          status,
          startDate,
          completedDate,
          price,
          location,
          description,
          hasReview,
          rating,
          projectUrl,
        });
      } catch {
        // Skip malformed cards
      }
    });

    return results;
  }) as Project[];

  // Apply status filter in JS if server-side filter didn't work
  let filteredProjects = projects;
  if (params.status && params.status !== "all") {
    filteredProjects = projects.filter((p) => {
      const statusLower = p.status.toLowerCase();
      if (params.status === "active") {
        return (
          statusLower.includes("active") ||
          statusLower.includes("progress") ||
          statusLower.includes("open")
        );
      } else if (params.status === "completed") {
        return (
          statusLower.includes("complete") ||
          statusLower.includes("done") ||
          statusLower.includes("finished")
        );
      }
      return true;
    });
  }

  await saveSession(page, context).catch(() => {});

  return {
    projects: filteredProjects,
    totalCount: filteredProjects.length,
    requiresLogin: false,
    message: filteredProjects.length > 0
      ? `Found ${filteredProjects.length} project(s).`
      : "No projects found for the specified filter.",
  };
}
