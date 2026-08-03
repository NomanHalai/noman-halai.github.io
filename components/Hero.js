import styles from './Hero.module.css';

export default function Hero({ data }) {
  return (
    <header className={styles.hero}>
      <div className={styles.profileContainer}>
        <img src="/Profile.jpg" alt={data.name} className={styles.profilePhoto} />
      </div>
      <h1 className={styles.name}>
        {data.name}
      </h1>
      <h2 className={styles.title}>
        {data.title}
      </h2>
      <p className={styles.desc}>{data.about}</p>
    </header>
  );
}
