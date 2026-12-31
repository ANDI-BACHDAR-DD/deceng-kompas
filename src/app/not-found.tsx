import Link from "next/link";
import { Page } from "@/components/shell/page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <Page title="Nothing here" lead="This address leads nowhere. The map is where it always is."><Button asChild variant="cyan"><Link href="/">Go to the map</Link></Button></Page>;
}
