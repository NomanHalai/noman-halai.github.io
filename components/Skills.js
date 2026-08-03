import styles from './Skills.module.css';

export default function Skills({ skills }) {
  return (
    <section id="skills" className={styles.section}>
      <h3 className={styles.title}>Skills</h3>
      <div className={styles.grid}>
        {skills.map((skill, i) => (
          <div className={`${styles.card} ${styles[skill.color]}`} key={i}>
            <div className={styles.cardHeader}>
              <span className={styles.icon}>{skill.icon}</span>
              <span className={styles.cardTitle}>{skill.title}</span>
            </div>
            <div className={styles.tags}>
              {skill.tags.map((tag, j) => (
                <span className={`${styles.tag} ${styles[skill.color + 'Tag']}`} key={j}>{tag}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
