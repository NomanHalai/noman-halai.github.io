import styles from './Contact.module.css';

export default function Contact({ data }) {
  return (
    <section id="contact" className={styles.section}>
      <h3 className={styles.title}>Get In Touch</h3>
      <p className={styles.sub}>I&apos;m always open to interesting opportunities, collaborations, and conversations. Drop me a message!</p>
      <a href={`mailto:${data.email}`} className={styles.email}>{data.email}</a>
      <div className={styles.links}>
        <a href={data.linkedin} target="_blank" rel="noreferrer" className="btn-primary">LinkedIn ↗</a>
        <a href={`tel:${data.phone}`} className="btn-outline">{data.phone}</a>
      </div>
    </section>
  );
}
