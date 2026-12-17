import type { Metadata } from "next";
import Home from "../page";
export const metadata:Metadata={
 title:"Explore NoteStuff · Interactive demo",
 description:"Step into Maya’s travel journal, browse friends’ postcards and sketch a project in shared notes. Try it without signing in."
};
export default function Demo(){return <Home/>}
