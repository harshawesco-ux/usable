import type { Metadata } from "next";
import "./styles.css";
export const metadata:Metadata={title:"Usable | Research workspace",description:"Evidence-led usability testing"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
