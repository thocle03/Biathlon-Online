import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { db } from './db/db'
import initialData from './data/initialData.json'

// Helper to ensure types match (especially Date objects)
const seedDatabase = async () => {
  try {
    const raw: any = initialData;
    await db.transaction(
      'rw',
      [db.competitors, db.events, db.races, db.shootingContests, db.shootingMatches],
      async () => {
        await db.competitors.clear();
        await db.events.clear();
        await db.races.clear();
        await db.shootingContests.clear();
        await db.shootingMatches.clear();

        if (Array.isArray(raw.competitors) && raw.competitors.length > 0) {
          await db.competitors.bulkAdd(raw.competitors);
        }

        if (Array.isArray(raw.events) && raw.events.length > 0) {
          const events = raw.events.map((e: any) => ({
            ...e,
            date: new Date(e.date),
          }));
          await db.events.bulkAdd(events);
        }

        if (Array.isArray(raw.races) && raw.races.length > 0) {
          await db.races.bulkAdd(raw.races);
        }

        if (Array.isArray(raw.shootingContests) && raw.shootingContests.length > 0) {
          const contests = raw.shootingContests.map((c: any) => ({
            ...c,
            date: new Date(c.date),
          }));
          await db.shootingContests.bulkAdd(contests);
        }

        if (Array.isArray(raw.shootingMatches) && raw.shootingMatches.length > 0) {
          await db.shootingMatches.bulkAdd(raw.shootingMatches);
        }
      }
    );
    console.log("Database seeded successfully");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
};

seedDatabase().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
});
