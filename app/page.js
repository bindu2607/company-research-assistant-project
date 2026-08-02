"use client"

import { useState, useEffect, useRef } from "react"

const MODEL_OPTIONS = [
    { id: "openrouter/auto", label: "Auto (Recommended)" },
    { id: "anthropic/claude-sonnet-4.5", label: "Claude Sonnet 4.5" },
    { id: "openai/gpt-4o", label: "GPT-4o" },
    { id: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
    { id: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B" },
    { id: "custom", label: "Custom model ID" },
]

const PROGRESS_STEPS = [
    "Searching for official website...",
    "Crawling website pages...",
    "Gathering public information...",
    "Analyzing with AI...",
    "Identifying competitors...",
]

const EXAMPLE_CHIPS = ["stripe.com", "Tesla", "Microsoft", "OpenAI"]

export default function Home() {
    const [messages, setMessages] = useState([])
    const [input, setInput] = useState("")
    const [loading, setLoading] = useState(false)
    const [progressStep, setProgressStep] = useState("")

    const [sidebarTab, setSidebarTab] = useState("api")

    const [model, setModel] = useState(MODEL_OPTIONS[0].id)
    const [customModel, setCustomModel] = useState("")
    const [openrouterKey, setOpenrouterKey] = useState("")
    const [serperKey, setSerperKey] = useState("")
    const [apiSaved, setApiSaved] = useState(false)

    const [discordConfig, setDiscordConfig] = useState({
        botToken: "",
        channelId: "",
        applicantName: "",
        applicantEmail: "",
    })
    const [discordSaved, setDiscordSaved] = useState(false)

    const progressIntervalRef = useRef(null)

    useEffect(() => {
        try {
            const savedApi = localStorage.getItem("apiConfig")
            if (savedApi) {
                const parsed = JSON.parse(savedApi)
                setOpenrouterKey(parsed.openrouterKey || "")
                setSerperKey(parsed.serperKey || "")
                setModel(parsed.model || MODEL_OPTIONS[0].id)
                setCustomModel(parsed.customModel || "")
            }
            const savedDiscord = localStorage.getItem("discordConfig")
            if (savedDiscord) setDiscordConfig(JSON.parse(savedDiscord))
        } catch (e) {
            // ignore bad saved data
        }
    }, [])

    const keysConfigured = Boolean(openrouterKey && serperKey)

    function saveApiConfig() {
        try {
            localStorage.setItem(
                "apiConfig",
                JSON.stringify({ openrouterKey, serperKey, model, customModel })
            )
        } catch (e) {
            // localStorage might be unavailable, config still works for this session
        }
        setApiSaved(true)
        setTimeout(() => setApiSaved(false), 1800)
    }

    function saveDiscordConfig() {
        try {
            localStorage.setItem("discordConfig", JSON.stringify(discordConfig))
        } catch (e) {
            // localStorage might be unavailable, config still works for this session
        }
        setDiscordSaved(true)
        setTimeout(() => setDiscordSaved(false), 1800)
    }

    async function runResearch(query, activeModel) {
        setMessages((prev) => [...prev, { role: "user", content: query }])
        setLoading(true)

        let stepIndex = 0
        setProgressStep(PROGRESS_STEPS[0])
        progressIntervalRef.current = setInterval(() => {
            stepIndex = Math.min(stepIndex + 1, PROGRESS_STEPS.length - 1)
            setProgressStep(PROGRESS_STEPS[stepIndex])
        }, 2200)

        try {
            const res = await fetch("/api/research", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    input: query,
                    model: activeModel,
                    openrouterKey: openrouterKey || undefined,
                    serperKey: serperKey || undefined,
                }),
            })

            const data = await res.json()

            if (!res.ok) {
                setMessages((prev) => [
                    ...prev,
                    { role: "error", content: data.error || "Something went wrong", query, activeModel },
                ])
            } else {
                const sentToDiscord = await sendToDiscordIfConfigured(data)
                setMessages((prev) => [...prev, { role: "assistant", content: data, sentToDiscord }])
            }
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { role: "error", content: "Unable to reach the server. Check your connection and try again.", query, activeModel },
            ])
        }

        clearInterval(progressIntervalRef.current)
        setLoading(false)
    }

    async function handleSubmit(e) {
        e.preventDefault()
        if (!input.trim() || loading) return

        const query = input.trim()
        const activeModel = model === "custom" ? customModel.trim() : model
        setInput("")

        await runResearch(query, activeModel)
    }

    async function handleRetry(query, activeModel) {
        if (loading) return
        await runResearch(query, activeModel)
    }

    function useExample(value) {
        setInput(value)
    }

    async function sendToDiscordIfConfigured(companyData) {
        if (!discordConfig.botToken || !discordConfig.channelId) return false

        try {
            const pdfRes = await fetch("/api/pdf", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(companyData),
            })
            if (!pdfRes.ok) return false

            const pdfBlob = await pdfRes.blob()
            const pdfBase64 = await blobToBase64(pdfBlob)

            const discordRes = await fetch("/api/discord", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...discordConfig,
                    companyName: companyData.companyName,
                    companyWebsite: companyData.website,
                    pdfBase64,
                }),
            })

            return discordRes.ok
        } catch (err) {
            console.error("Discord auto send failed", err)
            return false
        }
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result.split(",")[1])
            reader.onerror = reject
            reader.readAsDataURL(blob)
        })
    }

    async function downloadPdf(companyData) {
        const res = await fetch("/api/pdf", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(companyData),
        })

        if (!res.ok) {
            alert("Unable to generate PDF. Try again.")
            return
        }

        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `${companyData.companyName}_report.pdf`
        a.click()
        URL.revokeObjectURL(url)
    }

    return ( <
            div className = "app" >
            <
            aside className = "sidebar" >
            <
            div className = "brand" >
            <
            div className = "brand-logo" > R < /div> <
            div >
            <
            div className = "brand-name" > Research AI < /div> <
            div className = "brand-sub" > COMPANY INTELLIGENCE < /div> <
            /div> <
            /div>

            <
            button className = "side-btn new-research-btn"
            onClick = {
                () => setMessages([]) } >
            +New Research <
            /button>

            <
            div className = "tab-toggle" >
            <
            button className = { sidebarTab === "api" ? "tab-btn active" : "tab-btn" }
            onClick = {
                () => setSidebarTab("api") } >
            API <
            /button> <
            button className = { sidebarTab === "discord" ? "tab-btn active" : "tab-btn" }
            onClick = {
                () => setSidebarTab("discord") } >
            DISCORD <
            /button> <
            /div>

            {
                sidebarTab === "api" && ( <
                    div className = "tab-panel" >
                    <
                    label className = "field-label" > OpenRouter API Key < /label> <
                    input className = "field-input"
                    type = "password"
                    placeholder = "sk-or-v1-..."
                    value = { openrouterKey }
                    onChange = {
                        (e) => setOpenrouterKey(e.target.value) }
                    />

                    <
                    label className = "field-label" > Serper.dev API Key < /label> <
                    input className = "field-input"
                    type = "password"
                    placeholder = "Your Serper key..."
                    value = { serperKey }
                    onChange = {
                        (e) => setSerperKey(e.target.value) }
                    />

                    <
                    label className = "field-label" > AI Model < /label> <
                    select className = "field-select"
                    value = { model }
                    onChange = {
                        (e) => setModel(e.target.value) } > {
                        MODEL_OPTIONS.map((m) => ( <
                            option key = { m.id }
                            value = { m.id } > { m.label } <
                            /option>
                        ))
                    } <
                    /select> {
                        model === "custom" && ( <
                            input className = "field-input"
                            placeholder = "e.g. mistralai/mixtral-8x7b"
                            value = { customModel }
                            onChange = {
                                (e) => setCustomModel(e.target.value) }
                            />
                        )
                    }

                    <
                    button className = "save-btn"
                    onClick = { saveApiConfig } > { apiSaved ? "Saved \u2713" : "Save Configuration" } <
                    /button>

                    <
                    div className = "how-it-works" >
                    <
                    div className = "how-title" > HOW IT WORKS < /div> <
                    ol >
                    <
                    li > Enter a company name or URL < /li> <
                    li > Serper.dev searches and crawls it < /li> <
                    li > OpenRouter AI generates insights < /li> <
                    li > Download a professional PDF report < /li> <
                    /ol> <
                    /div> <
                    /div>
                )
            }

            {
                sidebarTab === "discord" && ( <
                    div className = "tab-panel" >
                    <
                    div className = "info-box" >
                    <
                    div className = "info-title" > Discord Bot Integration < /div> <
                    div className = "info-text" >
                    After research completes, the report auto - sends to your configured channel. <
                    /div> <
                    /div>

                    <
                    label className = "field-label" > Bot Token < /label> <
                    input className = "field-input"
                    type = "password"
                    placeholder = "Bot token..."
                    value = { discordConfig.botToken }
                    onChange = {
                        (e) => setDiscordConfig({...discordConfig, botToken: e.target.value }) }
                    />

                    <
                    label className = "field-label" > Channel ID < /label> <
                    input className = "field-input"
                    placeholder = "0000000000000000"
                    value = { discordConfig.channelId }
                    onChange = {
                        (e) => setDiscordConfig({...discordConfig, channelId: e.target.value }) }
                    />

                    <
                    div className = "applicant-heading" > APPLICANT DETAILS < /div>

                    <
                    label className = "field-label" > Full Name < /label> <
                    input className = "field-input"
                    placeholder = "Your full name"
                    value = { discordConfig.applicantName }
                    onChange = {
                        (e) => setDiscordConfig({...discordConfig, applicantName: e.target.value }) }
                    />

                    <
                    label className = "field-label" > Email Address < /label> <
                    input className = "field-input"
                    placeholder = "email@example.com"
                    value = { discordConfig.applicantEmail }
                    onChange = {
                        (e) => setDiscordConfig({...discordConfig, applicantEmail: e.target.value }) }
                    />

                    <
                    button className = "save-btn discord-save"
                    onClick = { saveDiscordConfig } > { discordSaved ? "Saved \u2713" : "Save Discord Config" } <
                    /button> <
                    /div>
                )
            }

            <
            div className = "sidebar-footer" > OPENROUTER· SERPER· JSPDF < /div> <
            /aside>

            <
            main className = "main" >
            <
            div className = "main-header" >
            <
            span className = "main-title" > Company Research < /span> <
            span className = "live-badge" >
            <
            span className = "live-dot" / > LIVE <
            /span> <
            /div>

            <
            div className = "chat-area" > {
                messages.length === 0 && ( <
                    div className = "empty-state" >
                    <
                    div className = "eyebrow" > AI - POWERED INTELLIGENCE < /div> <
                    h1 >
                    Know any company <
                    br / >
                    in minutes. <
                    /h1> <
                    p >
                    Enter a company name or website URL to get AI - powered insights,
                    competitor analysis, pain points, and a professional PDF report. <
                    /p> <
                    div className = "example-chips" > {
                        EXAMPLE_CHIPS.map((chip) => ( <
                            button key = { chip }
                            className = "chip"
                            onClick = {
                                () => useExample(chip) } > { chip } <
                            /button>
                        ))
                    } <
                    /div> {
                        !keysConfigured && ( <
                            div className = "config-hint" > Configure API keys in the sidebar to get started < /div>
                        )
                    } <
                    /div>
                )
            }

            {
                messages.map((msg, i) => ( <
                        div key = { i }
                        className = { `message ${msg.role}` } > {
                            msg.role === "user" && < div className = "user-bubble" > { msg.content } < /div>}

                            {
                                msg.role === "error" && ( <
                                    div className = "error-bubble" >
                                    <
                                    p > { msg.content } < /p> <
                                    button className = "retry-btn"
                                    onClick = {
                                        () => handleRetry(msg.query, msg.activeModel) } >
                                    Retry <
                                    /button> <
                                    /div>
                                )
                            }

                            {
                                msg.role === "assistant" && ( <
                                    ResultCard data = { msg.content }
                                    sentToDiscord = { msg.sentToDiscord }
                                    onDownload = {
                                        () => downloadPdf(msg.content) }
                                    />
                                )
                            } <
                            /div>
                        ))
                }

                {
                    loading && < div className = "loading-bubble" > { progressStep } < /div>} <
                        /div>

                    <
                    form className = "input-bar"
                    onSubmit = { handleSubmit } >
                        <
                        input
                    className = "main-input"
                    placeholder = "Enter a company name (e.g. Stripe) or website URL (e.g. https://stripe.com)..."
                    value = { input }
                    onChange = {
                        (e) => setInput(e.target.value) }
                    /> <
                    button type = "submit"
                    disabled = { loading } > { loading ? "Researching..." : "Research \u2192" } <
                        /button> <
                        /form> <
                        div className = "input-hint" > ENTER TO RESEARCH· SHIFT + ENTER FOR NEW LINE < /div> <
                        /main> <
                        /div>
                )
            }

            function ResultCard({ data, onDownload, sentToDiscord }) {
                const completenessItems = [
                    Boolean(data.phone),
                    Boolean(data.address),
                    (data.products || []).length > 0,
                    (data.competitors || []).length > 0,
                ]
                const completenessScore = completenessItems.filter(Boolean).length

                return ( <
                    div className = "result-card" >
                    <
                    div className = "result-header" >
                    <
                    div >
                    <
                    h3 > { data.companyName } < /h3> {
                        data.website && ( <
                            a className = "result-website"
                            href = { data.website }
                            target = "_blank"
                            rel = "noreferrer" > { data.website } <
                            /a>
                        )
                    } <
                    /div> <
                    span className = "complete-badge" > RESEARCH COMPLETE < /span> <
                    /div>

                    <
                    div className = "info-grid" >
                    <
                    div className = "info-box-item" >
                    <
                    div className = "info-box-label" > PHONE < /div> <
                    div className = "info-box-value" > { data.phone || "Not publicly listed" } < /div> <
                    /div> <
                    div className = "info-box-item" >
                    <
                    div className = "info-box-label" > ADDRESS < /div> <
                    div className = "info-box-value" > { data.address || "Not publicly listed" } < /div> <
                    /div> <
                    /div>

                    {
                        data.summary && ( <
                            >
                            <
                            h4 > Summary < /h4> <
                            p className = "summary-text" > { data.summary } < /p> <
                            />
                        )
                    }

                    <
                    h4 > Products & Services < /h4> <
                    div className = "pill-row" > {
                        (data.products || []).map((p, i) => ( <
                            span className = "pill"
                            key = { i } > { p } <
                            /span>
                        ))
                    } <
                    /div>

                    <
                    h4 > AI - Generated Pain Points < /h4> <
                    ul className = "pain-points" > {
                        (data.painPoints || []).map((p, i) => ( <
                            li key = { i } > { p } < /li>
                        ))
                    } <
                    /ul>

                    <
                    h4 > Competitors < /h4> <
                    div className = "competitor-grid" > {
                        (data.competitors || []).map((c, i) => ( <
                            div className = "competitor-card"
                            key = { i } >
                            <
                            div className = "competitor-name" > { c.name } < /div> {
                                c.website && ( <
                                    a href = { c.website }
                                    target = "_blank"
                                    rel = "noreferrer"
                                    className = "competitor-link" > { c.website } <
                                    /a>
                                )
                            } <
                            /div>
                        ))
                    } <
                    /div>

                    {
                        data.sourcesUsed && data.sourcesUsed.length > 0 && ( <
                            details className = "sources-details" >
                            <
                            summary > Sources({ data.sourcesUsed.length }
                                pages analyzed) < /summary> <
                            ul className = "sources-list" > {
                                data.sourcesUsed.map((url, i) => ( <
                                    li key = { i } >
                                    <
                                    a href = { url }
                                    target = "_blank"
                                    rel = "noreferrer" > { url } <
                                    /a> <
                                    /li>
                                ))
                            } <
                            /ul> <
                            /details>
                        )
                    }

                    <
                    div className = "result-footer" >
                    <
                    span className = "completeness-badge" > { completenessScore }
                    /4 data points found</span >
                    <
                    div className = "result-actions" >
                    <
                    button className = "download-btn"
                    onClick = { onDownload } > ↓Download PDF Report <
                    /button> {
                        sentToDiscord && < span className = "discord-sent" > ✓Sent to Discord < /span>} <
                            /div> <
                            /div> <
                            /div>
                    )
                }