import Head from 'next/head';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import Stats from '../components/Stats';
import Skills from '../components/Skills';
import Experience from '../components/Experience';
import Projects from '../components/Projects';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import data from '../data/portfolio.json';

export default function Home() {
  return (
    <>
      <Head>
        <title>{data.name} — {data.title}</title>
        <meta name="description" content={data.about} />
        <meta name="keywords" content="Noman Halai, .NET Developer, Ahmedabad, C#, Flutter, ASP.NET, Full Stack Developer" />
        <meta name="author" content="Noman Halai" />
        <meta name="robots" content="index, follow" />

        <meta property="og:title" content={`${data.name} — ${data.title}`} />
        <meta property="og:description" content={data.about} />
        <meta property="og:type" content="website" />
       <meta property="og:url" content="https://noman-halai.web.app" />
  
        <link rel="canonical" href="https://noman-halai.web.app" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
  <meta name="google-site-verification" content="BGIWdPCDvn9y_fTqJFmvWDT912mb-_AsbKxy1-ClCE4" />
      </Head>

      <main className="split-layout">
        <div className="split-left">
          <Hero data={data} />
        </div>
        <div className="split-right">
          <Experience experience={data.experience} />
          <Projects projects={data.projects} />
          <Skills skills={data.skills} />
          <Stats stats={data.stats} />
          <Contact data={data} />
        </div>
        <Navbar />
      </main>
      <Footer data={data} />
    </>
  );
}
