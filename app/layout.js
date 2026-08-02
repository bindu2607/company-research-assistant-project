import "./globals.css"

export const metadata = {
    title: "Company Research Assistant",
    description: "Research any company using AI",
}

export default function RootLayout({ children }) {
    return ( <
        html lang = "en" >
        <
        body > { children } < /body> <
        /html>
    )
}