const SERPER_URL = "https://google.serper.dev/search"

const IGNORED_HOSTS = [
    "wikipedia.org",
    "linkedin.com",
    "facebook.com",
    "twitter.com",
    "x.com",
    "instagram.com",
    "youtube.com",
    "crunchbase.com",
    "glassdoor.com",
]

async function serperSearch(query, apiKey) {
    const key = apiKey || process.env.SERPER_API_KEY

    if (!key) {
        throw new Error("No Serper API key configured")
    }

    const res = await fetch(SERPER_URL, {
        method: "POST",
        headers: {
            "X-API-KEY": key,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ q: query }),
        signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
        throw new Error("Serper request failed with status " + res.status)
    }

    return res.json()
}

export async function findOfficialWebsite(companyName, apiKey) {
    const data = await serperSearch(`${companyName} official website`, apiKey)
    const results = data.organic || []

    for (const item of results) {
        try {
            const host = new URL(item.link).hostname
            if (!IGNORED_HOSTS.some((bad) => host.includes(bad))) {
                return item.link
            }
        } catch (e) {
            continue
        }
    }

    return results[0] ? .link || null
}

export async function searchCompanyInfo(companyName, apiKey) {
    const data = await serperSearch(`${companyName} contact address phone number`, apiKey)
    return data.organic || []
}

export async function searchCompetitors(companyName, apiKey) {
    const data = await serperSearch(`${companyName} competitors alternatives`, apiKey)
    return data.organic || []
}