import { NextResponse } from "next/server"
import { findOfficialWebsite, searchCompanyInfo, searchCompetitors } from "@/lib/serper"
import { crawlWebsite } from "@/lib/crawler"
import { analyzeCompany } from "@/lib/openrouter"

export const maxDuration = 60

export async function POST(req) {
    try {
        const body = await req.json()
        const input = (body.input || "").trim()
        const model = body.model
        const openrouterKey = body.openrouterKey || undefined
        const serperKey = body.serperKey || undefined

        if (!input) {
            return NextResponse.json({ error: "Please enter a company name or website URL" }, { status: 400 })
        }

        if (!openrouterKey && !process.env.OPENROUTER_API_KEY) {
            return NextResponse.json({ error: "No OpenRouter API key found. Add one in the sidebar under API settings, or set OPENROUTER_API_KEY in your environment." }, { status: 400 })
        }

        if (!serperKey && !process.env.SERPER_API_KEY) {
            return NextResponse.json({ error: "No Serper API key found. Add one in the sidebar under API settings, or set SERPER_API_KEY in your environment." }, { status: 400 })
        }

        let website
        let companyName

        if (isUrl(input)) {
            website = normalizeWebsite(input)
            companyName = guessNameFromUrl(website)
        } else {
            companyName = input
            try {
                website = await findOfficialWebsite(input, serperKey)
            } catch (err) {
                console.error("Serper lookup failed", err)
                return NextResponse.json({ error: "Search service is unavailable right now. Check that your Serper API key is valid, or try entering the website URL directly instead of the company name." }, { status: 500 })
            }
            if (!website) {
                return NextResponse.json({ error: "Could not find an official website for this company. Try entering the website URL directly instead." }, { status: 404 })
            }
        }

        const [pages, infoResults, competitorResults] = await Promise.all([
            crawlWebsite(website).catch((err) => {
                console.error("Crawl failed", err)
                return []
            }),
            searchCompanyInfo(companyName, serperKey).catch((err) => {
                console.error("Info search failed", err)
                return []
            }),
            searchCompetitors(companyName, serperKey).catch((err) => {
                console.error("Competitor search failed", err)
                return []
            }),
        ])

        const websiteText = pages.map((p) => `${p.title}\n${p.text}`).join("\n\n")
        const infoText = infoResults.map((r) => `${r.title}: ${r.snippet}`).join("\n")
        const competitorText = competitorResults.map((r) => `${r.title}: ${r.snippet} (${r.link})`).join("\n")

        if (!websiteText && !infoText) {
            return NextResponse.json({ error: "Could not gather enough information about this company. The website may be blocking automated access, or the company name may need to be more specific." }, { status: 404 })
        }

        let analysis
        try {
            analysis = await analyzeCompany(companyName, websiteText, infoText + "\n\n" + competitorText, model, openrouterKey)
        } catch (err) {
            console.error("AI analysis failed", err)
            return NextResponse.json({ error: "AI analysis failed. Check your OpenRouter API key, or try selecting a different model from the dropdown." }, { status: 500 })
        }

        if (!analysis) {
            return NextResponse.json({ error: "The AI model did not return a usable response. Try selecting a different model and researching again." }, { status: 500 })
        }

        const result = {
            companyName: analysis.companyName || companyName,
            website,
            phone: analysis.phone || "",
            address: analysis.address || "",
            summary: analysis.summary || "",
            products: analysis.products || [],
            painPoints: analysis.painPoints || [],
            competitors: analysis.competitors || [],
            pagesFound: pages.length,
            sourcesUsed: pages.map((p) => p.url),
            modelUsed: model || "openrouter/auto",
        }

        return NextResponse.json(result)
    } catch (err) {
        console.error("Research failed", err)
        return NextResponse.json({ error: "Something went wrong while researching this company. Please try again in a moment." }, { status: 500 })
    }
}

function isUrl(str) {
    return /^https?:\/\//i.test(str) || /^www\./i.test(str) || /\.[a-z]{2,}(\/|$)/i.test(str)
}

function normalizeWebsite(str) {
    if (!/^https?:\/\//i.test(str)) {
        return "https://" + str
    }
    return str
}

function guessNameFromUrl(url) {
    try {
        const hostname = new URL(url).hostname.replace("www.", "")
        const name = hostname.split(".")[0]
        return name.charAt(0).toUpperCase() + name.slice(1)
    } catch (e) {
        return url
    }
}