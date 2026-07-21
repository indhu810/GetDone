import Navbar from './Navbar';
import Hero from './Hero';
import HowItWorks from './HowItWorks';
import Footer from './Footer';
import ExploreHub from './ExploreHub';
import { useAuth } from '../context/Usercontext';

export default function Home() {
  const { user } = useAuth();

  if (user) {
    return <ExploreHub />;
  }

  return (
    <>
      <Navbar />
      <Hero />
      <HowItWorks />
      <Footer />
    </>
  );
}