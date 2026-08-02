import { NextResponse } from "next/server"

export async function POST(req) {
    try {
        const body = await req.json()
        const { botToken, channelId, applicantName, applicantEmail, companyName, companyWebsite, pdfBase64 } = body

        if (!botToken || !channelId) {
            return NextResponse.json({ error: "Discord bot token and channel ID are required" }, { status: 400 })
        }

        const messageContent = [
            `New research report generated`,
            `Applicant: ${applicantName || "N/A"}`,
            `Email: ${applicantEmail || "N/A"}`,
            `Company: ${companyName || "N/A"}`,
            `Website: ${companyWebsite || "N/A"}`,
        ].join("\n")

        const form = new FormData()
        form.append("payload_json", JSON.stringify({ content: messageContent }))

        if (pdfBase64) {
            const pdfBuffer = Buffer.from(pdfBase64, "base64")
            const blob = new Blob([pdfBuffer], { type: "application/pdf" })
            const safeName = (companyName || "report").replace(/[^a-z0-9]/gi, "_")
            form.append("files[0]", blob, `${safeName}_report.pdf`)
        }

        const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
            method: "POST",
            headers: {
                Authorization: `Bot ${botToken}`,
            },
            body: form,
        })

        if (!res.ok) {
            const errText = await res.text()
            console.error("Discord send failed", errText)
            return NextResponse.json({ error: "Unable to send message to Discord. Check bot token and channel ID." }, { status: 500 })
        }

        return NextResponse.json({ success: true })
    } catch (err) {
        console.error("Discord integration error", err)
        return NextResponse.json({ error: "Unable to send to Discord. Try again." }, { status: 500 })
    }
}