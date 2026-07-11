import EventSite from "@/components/EventSite";
import { getTeams } from "@/lib/teams";

// Re-fetch team/flight data at most once a minute so roster updates in Supabase
// appear without a redeploy.
export const revalidate = 60;

export default async function Page() {
  const teams = await getTeams();
  return <EventSite teams={teams} />;
}
