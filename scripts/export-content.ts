import { writeFileSync } from 'node:fs';
import { INITIAL_APP_DATA } from '../src/data/defaultData';

writeFileSync(
  process.argv[2] || 'content-export.json',
  JSON.stringify(
    {
      festivalTitle: INITIAL_APP_DATA.festivalTitle,
      festivalTheme: INITIAL_APP_DATA.festivalTheme,
      dates: INITIAL_APP_DATA.dates,
      greetings: INITIAL_APP_DATA.greetings,
      announcements: INITIAL_APP_DATA.announcements,
      projects: INITIAL_APP_DATA.projects,
      schedules: INITIAL_APP_DATA.schedules
    },
    null,
    2
  ),
  'utf8'
);
console.log('wrote', process.argv[2] || 'content-export.json');
