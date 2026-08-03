import styles from './Projects.module.css';

export default function Projects({ projects }) {
  return (
    <section id="projects" className={styles.section}>
      <h3 className={styles.title}>Projects</h3>
      <div className={styles.grid}>
        {projects.map((p, i) => (
          <a href="#" className={styles.card} key={i}>
            <div className={styles.cardContent}>
              <h4 className={styles.name}>{p.name}</h4>
              <p className={styles.desc}>{p.desc}</p>
              <div className={styles.tags}>
                <span className={styles.role}>{p.role}</span>
                <span className={styles.period}>{p.period}</span>
              </div>
            </div>
            <svg className={styles.arrow} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M5.22 14.78a.75.75 0 001.06 0l7.22-7.22v5.69a.75.75 0 001.5 0v-7.5a.75.75 0 00-.75-.75h-7.5a.75.75 0 000 1.5h5.69l-7.22 7.22a.75.75 0 000 1.06z" clipRule="evenodd" />
            </svg>
          </a>
        ))}
      </div>
    </section>
  );
}
