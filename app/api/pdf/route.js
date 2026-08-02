import { NextResponse } from "next/server"
import { generatePdfBuffer } from "@/lib/pdf"

export async function POST(req) {
    try {
        const data = await req.json()

        if (!data.companyName) {
            return NextResponse.json({ error: "Missing company data" }, { status: 400 })
        }

        const pdfBuffer = await generatePdfBuffer(data)
        const safeName = data.companyName.replace(/[^a-z0-9]/gi, "_")

        return new NextResponse(pdfBuffer, {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${safeName}_report.pdf"`,
            },
        })
    } catch (err) {
        console.error("PDF generation failed", err)
        return NextResponse.json({ error: "Unable to generate PDF. Try again." }, { status: 500 })
    }
}