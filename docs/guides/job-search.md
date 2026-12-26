# Job search

CareerOS looks for jobs once a day, or when you choose **Search now** in Job Radar. It works for any profession.

## Set it up

Onboarding asks for all of this. To change it later, go to **Settings → Job search**.

1. **Job titles** you want, up to 5.
2. **Where you live.**
3. **Countries to look for work in.** For each one outside your own, say whether you'd need a visa.
4. **Remote work:** as well as on-site jobs, only remote, or none.
5. **Cities** in your own country, if you only want some of them.

## What you'll see

Only jobs you can take:

- On-site jobs in the countries you chose.
- Remote jobs that accept people in your country. CareerOS also reads the description, so a "worldwide" job that says "must be based in the US" is left out.
- Jobs abroad where you'd need a visa are marked. If the ad says there is no sponsorship, the job is left out.
- If a job doesn't say where it is, it's left out.

Job Radar shows how many jobs were left out, why, and some examples, so you can tell if something is set wrongly.

## Job sites and keys

| Site | Finds | Key |
| --- | --- | --- |
| Himalayas | Remote jobs worldwide | None |
| Adzuna | On-site jobs in 19 countries | Free, from [developer.adzuna.com](https://developer.adzuna.com/signup) |
| Indeed, LinkedIn | On-site jobs in most countries | [Apify](https://console.apify.com/settings/integrations) |
| Naukri | On-site jobs in India | Apify |

**Without a key you only get remote jobs.** Professions that mostly work on-site, such as nursing or pharmacy, will get very few.

Keys are encrypted, only used for your searches, and can be removed at any time.

### What Apify costs

Each search of one site costs at most 1 or 2 US cents. You set the most your Apify account may spend in a month (US$4 to start with), and CareerOS spreads that over the month. It checks what your whole account has spent before every search, and stops at your limit.

Indeed, LinkedIn and Naukri are read by scrapers other people publish on Apify. Those sites may not allow scraping in their terms, and a scraper can stop working. If one does, Job Radar says so and the other sites carry on.

## If you run the server

Set `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`, or `APIFY_API_TOKEN`, to share a key with everyone on your server. `JOB_SEARCH_DAILY=false` stops the daily searches. Job search is off in the public demo.
