import * as cheerio from "cheerio"

const IMPORTANT_PATHS = ["about", "product", "service", "solution", "contact", "pricing", "plan"]
const SKIP_PATHS = ["login", "signin", "sign-in", "signup", "sign-up", "register", "cart", "account", "privacy", "terms", "cookie"]
const MAX_PAGES = 7

export async function crawlWebsite(startUrl) {
    const baseUrl = new URL(startUrl)
    const pages = []

    const homePage = await fetchPage(startUrl)
    if (!homePage) {
        return pages
    }

    pages.push({ url: startUrl, title: homePage.title, text: homePage.text })

    const anchorLinks = findRelevantLinks(homePage.html, baseUrl)
    const sitemapLinks = await getSitemapLinks(baseUrl)
    const allLinks = Array.from(new Set([...anchorLinks, ...sitemapLinks.filter(isRelevantPath)]))

    const seen = new Set([normalizeUrl(startUrl)])
    const candidateLinks = []

    for (const link of allLinks) {
        const norm = normalizeUrl(link)
        if (seen.has(norm)) continue
        seen.add(norm)
        candidateLinks.push(link)
        if (candidateLinks.length >= MAX_PAGES - 1) break
    }

    const fetched = await Promise.all(candidateLinks.map(fetchPage))

    fetched.forEach((content, i) => {
        if (content) {
            pages.push({ url: candidateLinks[i], title: content.title, text: content.text })
        }
    })

    return pages
}

async function fetchPage(url) {
    try {
        const res = await fetch(url, {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; CompanyResearchBot/1.0)" },
            signal: AbortSignal.timeout(8000),
        })

        if (!res.ok) return null

        const contentType = res.headers.get("content-type") || ""
        if (!contentType.includes("text/html")) return null

        const html = await res.text()
        const $ = cheerio.load(html)

        $("script, style, nav, footer, noscript, svg").remove()

        const title = $("title").text().trim()
        const text = $("body").text().replace(/\s+/g, " ").trim().slice(0, 3000)

        return { html, title, text }
    } catch (err) {
        return null
    }
}

async function getSitemapLinks(baseUrl) {
    try {
        const res = await fetch(new URL("/sitemap.xml", baseUrl).href, {
            signal: AbortSignal.timeout(5000),
        })
        if (!res.ok) return []

        const xml = await res.text()
        const matches = xml.match(/<loc>(.*?)<\/loc>/g) || []
        return matches.map((m) => m.replace(/<\/?loc>/g, "").trim())
    } catch (err) {
        return []
    }
}

function findRelevantLinks(html, baseUrl) {
    const $ = cheerio.load(html)
    const found = new Set()

    $("a[href]").each((i, el) => {
        const href = $(el).attr("href")
        if (!href) return

        let absolute
        try {
            absolute = new URL(href, baseUrl.href)
        } catch (e) {
            return
        }

        if (absolute.hostname !== baseUrl.hostname) return
        absolute.hash = ""

        if (isRelevantPath(absolute.href)) {
            found.add(absolute.href)
        }
    })

    return Array.from(found)
}

function isRelevantPath(url) {
    try {
        const path = new URL(url).pathname.toLowerCase()
        if (SKIP_PATHS.some((skip) => path.includes(skip))) return false
        return IMPORTANT_PATHS.some((keep) => path.includes(keep))
    } catch (e) {
        return false
    }
}

function normalizeUrl(url) {
    try {
        const u = new URL(url)
        return (u.hostname + u.pathname).replace(/\/$/, "").toLowerCase()
    } catch (e) {
        return url
    }
}