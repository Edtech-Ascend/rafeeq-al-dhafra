import { redirect } from "next/navigation";

// Short address for the hackathon: everything lives on /demo.
export default function Showcase() {
  redirect("/demo");
}
