import styles from './Experience.module.css';

export default function Experience({ experience }) {
  return (
    <section id="experience" className={styles.section}>
      <h3 className={styles.title}>Experience</h3>
      <div className={styles.timeline}>
        {experience.map((job, idx) => (
          <div key={idx} className={styles.item}>
            <div className={styles.period}>{job.period}</div>
            <div className={styles.content}>
              <h4 className={styles.role}>{job.role}</h4>
              <div className={styles.company}>{job.company}</div>
              <p className={styles.desc}>{job.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
