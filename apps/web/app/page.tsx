import LandingPage from "../components/landing/landing-page";
import { isDemo } from "../lib/demo";

export default async function HomePage() {
  return <LandingPage demo={await isDemo()} />;
}
