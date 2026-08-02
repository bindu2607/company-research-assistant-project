const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

export async function analyzeCompany(companyName, websiteText, searchInfo, model, apiKey) {
    const selectedModel = model || "openrouter/auto"
    const prompt = buildPrompt(companyName, websiteText, searchInfo)

    let raw = await callOpenRouter(prompt, selectedModel, apiKey)
    let parsed = parseAiResponse(raw)

    if (!parsed) {
        raw = await callOpenRouter(
            prompt + "\n\nRespond with valid JSON only, nothing else, no markdown fences.",
            selectedModel,
            apiKey
        )
        parsed = parseAiResponse(raw)
    }

    return parsed
}

async function callOpenRouter(prompt, model, apiKey) {
    const key = apiKey || process.env.OPENROUTER_API_KEY

    if (!key) {
        throw new Error("No OpenRouter API key configured")
    }

    const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://company-research-assistant.vercel.app",
            "X-Title": "Company Research Assistant",
        },
        body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.4,
        }),
        signal: AbortSignal.timeout(30000),
    })

    if (!res.ok) {
        const errText = await res.text()
        throw new Error(`OpenRouter request failed: ${errText}`)
    }

    const data = await res.json()
    return data.choices ? .[0] ? .message ? .content || ""
}

function buildPrompt(companyName, websiteText, searchInfo) {
    return `You are researching a company called "${companyName}".

Website content collected from crawling their site:
${websiteText.slice(0, 6000) || "No website content available"}

Additional info found through web search:
${searchInfo.slice(0, 2000) || "No extra search info available"}

Based on this, respond with ONLY a JSON object in this exact format, no markdown fences, no extra text before or after:
{
  "companyName": "official company name based on what you read",
  "summary": "2 to 3 sentence company summary",
  "products": ["product or service 1", "product or service 2"],
  "painPoints": ["likely business challenge 1", "likely business challenge 2"],
  "phone": "phone number if found in the text above, else empty string",
  "address": "address if found in the text above, else empty string",
  "competitors": [{"name": "competitor name", "website": "competitor website or empty string"}]
}

Give 3 to 5 products, 2 to 4 pain points and 3 to 5 competitors. Pain points should be your own analysis of challenges this company likely faces given their market and offering, not things the company states about itself. Competitors should be real companies in the same industry and country where possible.`
}

function parseAiResponse(raw) {
    let cleaned = raw.trim()

    if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/```json/gi, "").replace(/```/g, "").trim()
    }

    try {
        return JSON.parse(cleaned)
    } catch (err) {
        const match = cleaned.match(/\{[\s\S]*\}/)
        if (match) {
            try {
                return JSON.parse(match[0])
            } catch (err2) {
                return null
            }
        }
        return null
    }
}