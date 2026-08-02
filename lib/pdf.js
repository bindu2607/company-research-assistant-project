import PDFDocument from "pdfkit"

const ACCENT = "#f0a020"
const DARK = "#121212"
const GRAY = "#555555"

export function generatePdfBuffer(data) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 0 })
        const chunks = []

        doc.on("data", (chunk) => chunks.push(chunk))
        doc.on("end", () => resolve(Buffer.concat(chunks)))
        doc.on("error", reject)

        const pageWidth = doc.page.width
        const margin = 50
        const contentWidth = pageWidth - margin * 2

        // Header band
        doc.rect(0, 0, pageWidth, 110).fill(DARK)
        doc
            .fillColor(ACCENT)
            .fontSize(10)
            .font("Helvetica-Bold")
            .text("COMPANY RESEARCH REPORT", margin, 34, { characterSpacing: 1 })
        doc
            .fillColor("#ffffff")
            .fontSize(24)
            .font("Helvetica-Bold")
            .text(data.companyName || "Unknown Company", margin, 54)
        doc.rect(0, 108, pageWidth, 3).fill(ACCENT)

        let y = 140

        function sectionHeading(title) {
            doc.fillColor(ACCENT).fontSize(12).font("Helvetica-Bold").text(title, margin, y)
            y += 18
            doc
                .moveTo(margin, y)
                .lineTo(pageWidth - margin, y)
                .strokeColor("#e0e0e0")
                .lineWidth(0.5)
                .stroke()
            y += 10
        }

        function bodyText(text, opts = {}) {
            doc.fillColor("#222222").font("Helvetica").fontSize(10.5)
            const height = doc.heightOfString(text, { width: contentWidth, ...opts })
            doc.text(text, margin, y, { width: contentWidth, ...opts })
            y += height + 6
        }

        function labelValue(label, value) {
            doc.fillColor(GRAY).font("Helvetica-Bold").fontSize(9.5).text(label, margin, y, { continued: true })
            doc.fillColor("#222222").font("Helvetica").fontSize(10.5).text("   " + (value || "Not available"))
            y += 16
        }

        function bulletList(items, emptyText) {
            doc.fillColor("#222222").font("Helvetica").fontSize(10.5)
            if (!items || items.length === 0) {
                doc.text(emptyText, margin, y)
                y += 16
                return
            }
            items.forEach((item) => {
                const bulletY = y + 4
                doc.circle(margin + 3, bulletY, 1.6).fill(ACCENT)
                doc.fillColor("#222222")
                const height = doc.heightOfString(item, { width: contentWidth - 14 })
                doc.text(item, margin + 12, y, { width: contentWidth - 14 })
                y += height + 6
            })
        }

        // Company Information
        sectionHeading("Company Information")
        labelValue("Website", data.website)
        labelValue("Phone Number", data.phone)
        labelValue("Address", data.address)
        y += 6

        // Summary
        sectionHeading("Summary")
        bodyText(data.summary || "No summary available")
        y += 6

        // Products
        sectionHeading("Products / Services")
        bulletList(data.products, "No product data found")
        y += 6

        // Pain points
        sectionHeading("AI-Generated Pain Points")
        bulletList(data.painPoints, "No pain points identified")
        y += 6

        // Competitors
        sectionHeading("Competitor Information")
        const competitors = data.competitors || []
        if (competitors.length === 0) {
            bodyText("No competitors identified")
        } else {
            competitors.forEach((c) => {
                doc.fillColor("#222222").font("Helvetica-Bold").fontSize(10.5).text(c.name, margin, y, { continued: !!c.website })
                if (c.website) {
                    doc.font("Helvetica").fillColor(ACCENT).text("   " + c.website)
                }
                y += 16
            })
        }

        // Footer
        doc
            .fillColor("#999999")
            .fontSize(8)
            .font("Helvetica")
            .text(
                `Generated on ${new Date().toLocaleDateString()} · AI-Powered Company Research Assistant`,
                margin,
                doc.page.height - 40, { width: contentWidth, align: "center" }
            )

        doc.end()
    })
}